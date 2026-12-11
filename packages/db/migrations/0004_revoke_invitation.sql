-- Revoking an invitation not yet accepted removes it and the account it made (G2, Loren 2026-12-11), so the address
-- can be invited again. Only those rows: the repository refuses anything accepted or linked.
GRANT DELETE ON invitation, app_user TO wanderlust_app;
