import assert from "node:assert/strict";
import { test } from "node:test";
import { decryptSecret, encryptSecret } from "./secret";

test("le secret se relit, un texte modifié est refusé, une clé courte aussi", () => {
  const previous = process.env.ENCRYPTION_KEY;
  process.env.ENCRYPTION_KEY = Buffer.alloc(32, 4).toString("base64");
  try {
    const payload = encryptSecret("secret-test");
    assert.equal(decryptSecret(payload), "secret-test");
    assert.equal(payload.includes("secret-test"), false);
    const [version, iv, tag, data] = payload.split(".");
    const flipped = Buffer.from(data ?? "", "base64url");
    flipped[0] ^= 1;
    assert.throws(() => decryptSecret([version, iv, tag, flipped.toString("base64url")].join(".")));
    process.env.ENCRYPTION_KEY = "court";
    assert.throws(() => encryptSecret("secret-test"));
  } finally {
    process.env.ENCRYPTION_KEY = previous;
  }
});
