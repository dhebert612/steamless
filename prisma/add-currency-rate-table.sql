-- Add CurrencyRate table (run manually if prisma db push fails due to schema drift)
-- Execute against your Steamless database

IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'CurrencyRate')
BEGIN
  CREATE TABLE [CurrencyRate] (
    [id] INT IDENTITY(1,1) NOT NULL,
    [code] NVARCHAR(10) NOT NULL,
    [rateToUsd] FLOAT NOT NULL,
    [updatedAt] DATETIME2 NOT NULL DEFAULT GETDATE(),
    CONSTRAINT [CurrencyRate_pkey] PRIMARY KEY ([id]),
    CONSTRAINT [CurrencyRate_code_key] UNIQUE ([code])
  );
END
