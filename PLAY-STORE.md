# MediCare – Google Play checklist

## 1. Build the files
```bash
# Play-safe variant (recommended for the store): no SEND_SMS permission
VARIANT=play ./build-android.sh                                     # -> dist/play/app-release.aab (+ APKs)
# Full variant – direct APK install / sideloading
VARIANT=full ./build-android.sh                                     # -> dist/full/app-release.aab / .apk
```
* Every successful debug APK build automatically increases `versionCode` and the patch part of `versionName`. The last values are stored in `android-version.txt` and shared by both variants. `VERSION_NAME` and `VERSION_CODE` can be set explicitly; an explicit `VERSION_CODE` must exceed the stored value.
* If this project has already been published, set the two lines in `android-version.txt` to the latest published version code and name before building. `VERSION_NAME` is what users see; the same values appear in *Settings → About*.
* First run creates the upload key `keystore/medicare-upload.jks` (+ `keystore.properties` with the random password). **Back both up offline.** Enroll in **Play App Signing** in the Play Console and upload `app-release.aab`.
* `dist/store/icon-512.png` and `feature-graphic-1024x500.png` are generated for the store listing.

## 2. Requirements that are already handled
| Requirement | How |
|---|---|
| App Bundle (.aab), signed | `bundleRelease` with upload key |
| targetSdk 36 (Android 16) – required for new apps and updates | Capacitor 8 (`variables.gradle`: compile/target 36, min 24) |
| 64-bit, adaptive icon, RTL | defaults + generated icons, `supportsRtl` |
| Prominent in-app disclosure before sensitive permissions | shown on first start (EN/DE/AR) |
| Doctors, appointments, emergency card and 30-day report | stored on-device; notifications use exact alarms and no SMS/location permissions |
| No cloud backup of health data | `allowBackup=false`, no cleartext traffic |
| No unused permissions | no contacts permission at all (system picker), `USE_EXACT_ALARM`, `READ/RECEIVE_SMS` removed; `play` variant also drops `SEND_SMS` and battery-exemption |
| Version info, developer credit | Settings → About |

## 3. Calls and SMS policy
The app does not send SMS automatically and requests no SMS permission. Calls start only when the user taps a phone or emergency button. The Android phone-picker is used for contact selection without a contacts permission.

## 4. Play Console – App content (suggested answers)
* **Privacy policy URL:** host `privacy-policy.md` as a web page (e.g. on your madenatyapp site) and enter the link.
* **Ads:** none. **Target audience:** adults (18+), not designed for children.
* **Data safety:** no data sent to your servers. Health data and phone numbers stay on-device. No location or SMS data is collected.
* **Health / medical declaration:** complete the health-apps declaration if shown; state it is a reminder tool, no diagnosis.
* **Content rating questionnaire:** no violence / gambling / user-generated content.
* **Permissions declarations:** `SCHEDULE_EXACT_ALARM` and notification permission for medication and appointment reminders.
* **Release tracks:** start with **Internal testing**; new personal developer accounts may need a closed test before production – check the current rules in your Play Console. Add at least 2 phone screenshots.

## 5. Store listing text
**EN** – Title: `MediCare – Medication Reminder` · Short: `Medication and appointment reminders with an emergency card.`
Full: MediCare reminds older people to take scheduled medication and attend appointments. Add medicines with daily, weekday, alternate-day or as-needed schedules, start and end dates, stock and notes. The app offers a 10-minute snooze, 30-minute follow-up, low-stock warning, doctors, appointments, blood-pressure/sugar/pulse logs and an emergency card with photo, age, blood type, allergies and medicines. Export a PDF or WhatsApp report with 30-day adherence, appointments, doctors and readings. Data stays on the phone. English / Deutsch / العربية.

**DE** – Titel: `MediCare – Medikamentenplan` · Kurz: `Medikamenten-Erinnerung für Senioren – warnt die Familie bei vergessener Dosis.`
Voll: MediCare erinnert ältere Menschen an ihre Medikamente und informiert die Familie, wenn eine Dosis nicht bestätigt wird. Medikamente mit Uhrzeit, Dosis, Vorrat und Hinweis (auch mit Foto) eintragen. Zur Einnahmezeit fragt die App „Hast du dein Medikament genommen?“ und liest es vor. Bei „Ja“ wird der Tag in der Wochentabelle grün. Keine Antwort? Nach 30 Minuten kommt eine zweite Erinnerung, danach werden bis zu 4 Notfallkontakte mit Name, Medikament und Standortlink benachrichtigt. Dazu: Vorrats-Warnung, Messwerte-Protokoll, PDF-/WhatsApp-Export, Backup, Deutsch / English / العربية. Alle Daten bleiben auf dem Handy. Entwickelt von Samir Rasslan, unterstützt von madenatyapp.

**AR** – العنوان: `تذكير الدواء – MediCare` · وصف قصير: `تذكير بالدواء لكبار السن مع تنبيه الأهل عند نسيان الجرعة.`
الوصف: يذكّر MediCare كبار السن بأخذ أدويتهم وحضور المواعيد. أضف الأدوية بجداول يومية أو أيام محددة أو يوماً بعد يوم أو عند الحاجة، مع تواريخ البداية والنهاية والكمية والملاحظات. يتضمن تأجيل التذكير 10 دقائق، متابعة بعد 30 دقيقة، تنبيه نفاد الدواء، الأطباء والمواعيد، القياسات وبطاقة طوارئ كبيرة تحتوي الصورة والاسم والعمر وفصيلة الدم والحساسيات والأمراض والأدوية. يمكن تصدير PDF أو إرساله عبر واتساب مع نسبة الالتزام آخر 30 يوماً والأطباء والمواعيد والقياسات. كل البيانات تبقى على الهاتف، بثلاث لغات.

## 6. Upload
Play Console → Create app → (App content forms above) → Testing → Internal testing → Create release → upload `dist/<variant>/app-release.aab` → review & roll out. Later updates: run the build script again (it advances both versions), rebuild with the **same keystore**, and upload the new AAB. (Automated upload via a Play service account/fastlane is possible after the first manual release.)
