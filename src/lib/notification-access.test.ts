import assert from "node:assert/strict";
import { test } from "node:test";
import { notificationAccess, phoneAddresses } from "./notification-access";

test("l'adresse du téléphone passe en https sur le port dédié", () => {
  assert.deepEqual(phoneAddresses("http://192.168.1.78:3000/parametres"), {
    httpsUrl: "https://192.168.1.78:3443",
    profileUrl: "http://192.168.1.78:3000/monitolove.mobileconfig",
  });
});

test("Safari sur iPhone en HTTP explique l'icône et le certificat", () => {
  const access = notificationAccess(
    { secure: false, ios: true, standalone: false, pushApi: false },
    "http://192.168.1.78:3000/parametres",
  );
  assert.equal(access.kind, "home-and-https");
});

test("l'icône déjà ouverte en https peut activer les notifications", () => {
  const access = notificationAccess(
    { secure: true, ios: true, standalone: true, pushApi: true },
    "https://192.168.1.78:3443/parametres",
  );
  assert.equal(access.kind, "ready");
});

test("Safari sur iPhone déjà en https demande seulement l'écran d'accueil", () => {
  const access = notificationAccess(
    { secure: true, ios: true, standalone: false, pushApi: false },
    "https://192.168.1.78:3443/parametres",
  );
  assert.equal(access.kind, "home-screen");
});
