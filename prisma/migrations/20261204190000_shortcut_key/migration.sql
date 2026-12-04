ALTER TABLE "UserConfig" ADD COLUMN "shortcutKeyHash" TEXT;
ALTER TABLE "UserConfig" ADD COLUMN "shortcutKeyEncrypted" TEXT;
CREATE UNIQUE INDEX "UserConfig_shortcutKeyHash_key" ON "UserConfig"("shortcutKeyHash");
