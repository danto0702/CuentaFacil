import type {
  Clock,
  Contract,
  Entity,
  GeneratedFile,
  Generator,
  Period,
  SocialSecurity,
  Store,
  SupportFile,
  SupportType,
} from '@cuentasbot/conversation';
import { contractSupportTypes, noteSupports, periodGoals, pilaMonthsFor } from '@cuentasbot/conversation';
import {
  buildTemplateContext,
  buildZips,
  type CuentaInput,
  docxToPdf,
  type ImageInput,
  mergeToPdf,
  type ObligationInput,
  renderDocx,
} from '@cuentasbot/docgen';
import { type IsoDate, monthNameEs, parseIso } from '@cuentasbot/shared';

export type TemplateKind = 'activity_report' | 'supervision_report';

/** Where entity templates come from (code-built in Phase 0; Storage + `templates` table in Phase 1). */
export interface TemplateProvider {
  get(entity: Entity, contract: Contract, kind: TemplateKind): Promise<Buffer>;
}

export interface GeneratorOptions {
  store: Store;
  clock: Clock;
  templates: TemplateProvider;
  /** WhatsApp Cloud API document limit; larger ZIPs are split. */
  maxDocumentBytes?: number;
  maxEvidencePerObligation?: number;
}

const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const upper = (s: string) => s.toLocaleUpperCase('es-CO');

/**
 * The support of a type that goes into the package: the last one the contractor sent (ADR-073). The issue date
 * does not decide: two files of the same day, or a date read wrong, left the old file in place.
 */
export function latest(supports: SupportFile[], code: string): SupportFile | undefined {
  return supports
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.code === code)
    .sort((a, b) => Date.parse(b.s.receivedAt) - Date.parse(a.s.receivedAt) || b.i - a.i)[0]?.s;
}

function fill(pattern: string, period: Period): string {
  const { year } = parseIso(period.to);
  return pattern.replace('{MES}', upper(monthNameEs(period.to))).replace('{AÑO}', String(year));
}

export class AccountGenerator implements Generator {
  constructor(private readonly opts: GeneratorOptions) {}

  /** Assembles the data of one account (contract + period) for the templates. */
  async buildInput(
    contractId: string,
    periodNumber: number,
  ): Promise<{
    input: CuentaInput;
    entity: Entity;
    contract: Contract;
    period: Period;
    supports: SupportFile[];
    types: SupportType[];
    /** The PILA of each contribution month found, oldest first. */
    pilas: SocialSecurity[];
  }> {
    const { store, clock } = this.opts;
    const contract = await store.getContract(contractId);
    const entity = await store.getEntity(contract.entityId);
    const user = await store.getUser(contract.userId);
    const periods = await store.listPeriods(contractId);
    const period = periods.find((p) => p.number === periodNumber);
    if (!period) throw new Error(`Period ${periodNumber} not found`);
    const drafts = await store.listDrafts(contractId, periodNumber);
    const notes = await store.listNotes(contractId, period.from, period.to);
    const maxEv = this.opts.maxEvidencePerObligation ?? 3;

    // Monthly goals with what the contractor said at the close (ADR-051), under their obligation.
    const goals = periodGoals(
      contract,
      periodNumber,
      await store.getGoalCounts(contract.userId, contractId, periodNumber),
    ).filter((g) => g.done != null);
    const obligations: ObligationInput[] = [];
    for (const o of contract.obligations) {
      const mine = o.kind === 'specific' ? goals.filter((x) => x.obligation === o.number) : [];
      const d = drafts.find((x) => x.obligationKey === o.key);
      const evIds = notes
        .filter((n) => noteSupports(n, o.key))
        .sort((a, b) => (a.date < b.date ? -1 : 1))
        .flatMap((n) => n.evidenceIds)
        .slice(0, maxEv);
      const evidences: ImageInput[] = [];
      for (const id of evIds) evidences.push({ data: (await store.getEvidence(id)).data });
      obligations.push({
        number: o.number,
        kind: o.kind,
        text: o.text,
        activities: d?.paragraphs ?? [],
        evidences,
        ...(mine.length
          ? { goals: mine.map((x) => ({ label: x.label, target: x.target, done: x.done! })) }
          : {}),
        ...(d?.status === 'not_applicable' && entity.settings.emptyObligations === 'omit' && !mine.length
          ? { omit: true }
          : {}),
      });
    }

    // One PILA per month the period touches (ADR-069); the tables go out blank for a month without it.
    const ssAll = (
      await Promise.all(
        pilaMonthsFor(entity.settings, period.from, period.to).map((m) =>
          store.getSocialSecurity(user.id, m),
        ),
      )
    ).filter((x): x is NonNullable<typeof x> => Boolean(x));
    const ss = ssAll.at(-1) ?? null;
    const supports = await store.listSupports(user.id);
    const types = [...(await store.listSupportTypes(entity.id)), ...contractSupportTypes(contract)];
    // Payments before this report: the vouchers registered for them, or else each delivered report with
    // its value ("Cuenta No. 01 – julio"), so the balance shows what was already billed.
    const vouchers = (await store.listPriorPayments(contractId)).filter((p) => p.periodNumber < periodNumber);
    const prior = periods
      .filter((p) => p.number < periodNumber && p.status === 'delivered')
      .sort((a, b) => a.number - b.number)
      .flatMap((p) => {
        const own = vouchers.filter((v) => v.periodNumber === p.number);
        return own.length
          ? own
          : [
              {
                voucher: `Cuenta No. ${String(p.number).padStart(2, '0')} – ${monthNameEs(p.from).toLowerCase()}`,
                amount: p.amount,
                periodNumber: p.number,
              },
            ];
      });
    const next = periods.find((p) => p.number === periodNumber + 1);
    const today = clock.today();
    const reportDate: IsoDate = period.reportDate ?? (today < period.to ? today : period.to);

    const input: CuentaInput = {
      entity: {
        name: entity.name,
        nit: entity.nit,
        city: entity.city,
        meeting: entity.settings.meeting,
        defaultActivityText: entity.settings.defaultActivityText,
        backgroundCheckDate: entity.settings.backgroundCheckDate,
        budgetExecution: entity.settings.budgetExecution,
        supervisionDuties: entity.settings.supervisionDuties,
        ebsCoordinators: entity.settings.ebsCoordinators,
      },
      contractor: {
        fullName: user.fullName,
        docNumber: user.docNumber,
        docIssuedIn: user.docIssuedIn,
        regime: user.regime,
        bankName: user.bankName,
        accountType: user.accountType,
        accountNumber: user.accountNumber,
        hasArl: user.hasArl,
      },
      contract: {
        number: contract.number,
        fullNumber: contract.fullNumber,
        year: contract.year,
        secopId: contract.secopId,
        object: contract.object,
        processName: contract.processName,
        startDate: contract.startDate,
        endDate: contract.endDate,
        termText: contract.termText,
        initialValue: contract.totalValue,
        additions: 0,
        hasExtension: false,
        monthlyValue: contract.monthlyValue,
        paymentsCount: contract.paymentsCount,
        reportNumberFormat: contract.reportNumberFormat,
        supervisor: contract.supervisor,
        obligations,
        contractorDuties: contract.contractorDuties.map((text) => ({ text })),
      },
      period: {
        number: period.number,
        from: period.from,
        to: period.to,
        amount: period.amount,
        executionPct: period.executionPct,
        items: contract.schedule?.find((s) => s.paymentNumber === period.number)?.items ?? [
          { concept: 'Honorarios', amount: period.amount },
        ],
        reportDate,
        ...(next ? { nextReportDate: next.to } : {}),
      },
      priorPayments: prior.map((p) => ({ voucher: p.voucher, amount: p.amount })),
      ...(ss ? { socialSecurity: ss } : {}),
      ...(ssAll.length ? { socialSecurities: ssAll } : {}),
      ...(latest(supports, 'FIRMA')
        ? { contractorSignature: { data: latest(supports, 'FIRMA')!.data } }
        : {}),
      certificates: {
        ...(latest(supports, 'POLICIA')?.issuedOn ? { policia: latest(supports, 'POLICIA')!.issuedOn! } : {}),
        ...(latest(supports, 'RNMC')?.issuedOn ? { rnmc: latest(supports, 'RNMC')!.issuedOn! } : {}),
        ...(latest(supports, 'PROCURADURIA')?.issuedOn
          ? { procuraduria: latest(supports, 'PROCURADURIA')!.issuedOn! }
          : {}),
        ...(latest(supports, 'CONTRALORIA')?.issuedOn
          ? { contraloria: latest(supports, 'CONTRALORIA')!.issuedOn! }
          : {}),
      },
    };
    return { input, entity, contract, period, supports, types, pilas: ssAll };
  }

  async generate(contractId: string, periodNumber: number): Promise<GeneratedFile[]> {
    const { input, entity, contract, period, supports, types, pilas } = await this.buildInput(
      contractId,
      periodNumber,
    );
    const ctx = await buildTemplateContext(input);
    const month = upper(monthNameEs(period.to));
    const year = parseIso(period.to).year;

    const activityDocx = await renderDocx(
      await this.opts.templates.get(entity, contract, 'activity_report'),
      ctx,
    );
    const supervisionDocx = await renderDocx(
      await this.opts.templates.get(entity, contract, 'supervision_report'),
      ctx,
    );
    const activityPdf = await docxToPdf(activityDocx);
    const supervisionPdf = await docxToPdf(supervisionDocx);

    const bundle = async (name: 'ANTECEDENTES' | 'AFILIACIONES') => {
      const parts = types
        .filter((t) => t.bundle === name)
        .sort((a, b) => (a.bundleOrder ?? 0) - (b.bundleOrder ?? 0))
        .map((t) => latest(supports, t.code))
        .filter((s): s is SupportFile => Boolean(s));
      return parts.length ? mergeToPdf(parts.map((s) => ({ data: s.data, mime: s.mime }))) : null;
    };
    const antecedentes = await bundle('ANTECEDENTES');
    const afiliaciones = await bundle('AFILIACIONES');
    // One PILA file per contribution month of the period (ADR-069); without the link, the latest PILA.
    const pilaFiles: { name: string; data: Buffer }[] = [];
    const usedPila = new Set<string>();
    for (const s of pilas) {
      // Original and adjustment sheets of the month, in one file (ADR-071).
      const ids = s.supportIds?.length ? s.supportIds : s.supportId ? [s.supportId] : [];
      const parts = ids
        .filter((id) => !usedPila.has(id))
        .map((id) => supports.find((x) => x.id === id))
        .filter((f): f is SupportFile => Boolean(f));
      if (!parts.length) continue;
      for (const f of parts) usedPila.add(f.id);
      const m = parseIso(s.contributionMonth);
      pilaFiles.push({
        name: `PLANILLA ${monthNameEs(s.contributionMonth).toUpperCase()} ${m.year}`,
        data: await mergeToPdf(parts.map((f) => ({ data: f.data, mime: f.mime }))),
      });
    }
    if (!pilaFiles.length) {
      const pila = latest(supports, 'PILA');
      if (pila)
        pilaFiles.push({
          name: `PLANILLA ${month} ${year}`,
          data: await mergeToPdf([{ data: pila.data, mime: pila.mime }]),
        });
    }

    const files: GeneratedFile[] = [
      { filename: `INFORME ${month} ${year}.pdf`, mime: 'application/pdf', data: activityPdf, group: 'pdf' },
      {
        filename: `INFORME DE SUPERVISIÓN ${month} ${year}.pdf`,
        mime: 'application/pdf',
        data: supervisionPdf,
        group: 'pdf',
      },
    ];
    if (antecedentes)
      files.push({ filename: 'ANTECEDENTES.pdf', mime: 'application/pdf', data: antecedentes, group: 'pdf' });
    if (afiliaciones)
      files.push({ filename: 'AFILIACIONES.pdf', mime: 'application/pdf', data: afiliaciones, group: 'pdf' });
    for (const f of pilaFiles)
      files.push({ filename: `${f.name}.pdf`, mime: 'application/pdf', data: f.data, group: 'pdf' });
    files.push(
      { filename: `INFORME ${month} ${year}.docx`, mime: DOCX, data: activityDocx, group: 'docx' },
      {
        filename: `INFORME DE SUPERVISIÓN ${month} ${year}.docx`,
        mime: DOCX,
        data: supervisionDocx,
        group: 'docx',
      },
    );

    const pkg = entity.settings.package;
    const root = fill(pkg.periodFolder, period);
    const upload = `${root}/${pkg.uploadFolder}`;
    const entries = [
      ...files
        .filter((f) => f.group === 'docx')
        .map((f) => ({ path: `${root}/${f.filename}`, data: f.data })),
      ...files
        .filter((f) => f.group === 'pdf')
        .map((f) => ({ path: `${upload}/${f.filename}`, data: f.data })),
    ];
    const zips = await buildZips(entries, this.opts.maxDocumentBytes ?? 100 * 1024 * 1024);
    const base = pkg.zipName.replace(/\.zip$/i, '');
    zips.forEach((z, i) => {
      files.push({
        filename: zips.length === 1 ? `${base}.zip` : `${base} (parte ${i + 1} de ${zips.length}).zip`,
        mime: 'application/zip',
        data: z,
        group: 'zip',
      });
    });
    return files;
  }
}
