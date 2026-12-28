-- Pascal Daily: 50 documents read by the AI per person and month (ADR-096).
alter table hey_usage drop constraint hey_usage_metric_check;
alter table hey_usage add constraint hey_usage_metric_check
  check (metric in ('recording_minutes', 'exact_reminders', 'sign_documents', 'pdf_conversions', 'read_documents'));
update hey_plans set quotas = quotas || '{"read_documents": 50}' where code = 'hey_pascal';
