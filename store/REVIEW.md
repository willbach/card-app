# Fold & Keep

Use the William Galebach personal account. The team ID is QA5Q4KR5J5.
The iOS bundle ID is `com.williamgalebach.foldandkeep`.
The SKU is `foldkeep-ios-001`. The primary language is English (US).
The category is Lifestyle. The support address is will@galebach.xyz.

[App Store Connect](https://appstoreconnect.apple.com/apps/6849553481) has a draft for version 1.0.0. The draft uses manual release. The app is free in all 175 current territories. New territories are enabled. Apple processed four iPhone screenshots and four iPad screenshots. The contact phone number stays in App Store Connect.

## Review notes

Choose **Explore the sample collection** on the sign-in screen. Open a card from Home, browse Cards, then check Albums and People. The sample collection uses bundled images and does not save to an account.

Sign in to test personal scans and reminders. Use the center scan button to photograph or import a card. Return to Home after saving a draft and reopen it. Tap the gear on Home. Under Card reminders, choose Enable notifications. Push delivery requires notification permission on a physical device.

To delete an account, tap the gear on Home and select **Delete account**. Confirm to request permanent removal.

## Before submission

- Provide App Review with access to the signed-in features. A sample collection alone does not demonstrate cloud sync or push delivery.
- Include onboarding analytics in the privacy responses. The service links a random installation ID, walkthrough version, start time and signup outcome to an account ID after sign-in.
- Check privacy responses for account email, names, user ID, device push token, user photos, notes, plan details and provider logs. Review the current Clerk, Cloudflare and Expo settings before making a declaration.
- Check the final age rating and export compliance against the shipping binary. The account holder confirmed content rights, availability, pricing and contact details.
- Confirm working Apple and Google sign-in, email verification, two-account isolation, camera capture, restoring a saved scan and receiving a notification on a physical iPhone.
- Verify that the Apple authorization is revoked when a user deletes an Apple-linked account. The Worker requests deletion from Clerk and retries failed requests.
