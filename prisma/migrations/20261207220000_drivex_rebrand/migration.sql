-- Rebrand from Vantage Security Consulting to DriveX.
-- Only touches settings still holding the old Vantage defaults; anything customised is left alone.
UPDATE "Setting" SET "value" = 'DriveX'
  WHERE "key" = 'companyName' AND "value" = 'Vantage Security Consulting';
UPDATE "Setting" SET "value" = 'Built to run. Built right here.'
  WHERE "key" = 'tagline' AND "value" IN ('See every angle. Cover every risk.', 'Built to run.');
