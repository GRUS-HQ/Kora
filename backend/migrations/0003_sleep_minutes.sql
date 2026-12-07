-- Sleep minutes: finer-grained duration alongside sleep_hours.
-- sleep_minutes is an INTEGER between 0 and 59; total sleep for stats is
-- sleep_hours + sleep_minutes / 60. NULL means "not reported".

ALTER TABLE daily_logs ADD COLUMN sleep_minutes INTEGER;
