import { readFileSync, writeFileSync } from "node:fs";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest = readFileSync(manifestPath, "utf8");
const marker = 'android:scheme="app.cherta.habits"';
if (!manifest.includes(marker)) {
  const activityClose = manifest.indexOf("</activity>");
  if (activityClose === -1) throw new Error("Android activity not found in AndroidManifest.xml");
  const intentFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="app.cherta.habits" android:host="auth" android:pathPrefix="/callback" />
            </intent-filter>
`;
  manifest = manifest.slice(0, activityClose) + intentFilter + manifest.slice(activityClose);
  writeFileSync(manifestPath, manifest);
}
console.log("Cherta email-confirmation deep link configured.");
