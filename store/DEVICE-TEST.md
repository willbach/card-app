# iPhone test before distribution

Use a development copy with the personal team and the production service. Use test card images. Saved scans can upload during editing. Keep credentials, verification codes and push tokens out of logs.

1. Launch from the icon. Check the sign-in screen. Close the app and open it again.
2. Select **Explore the sample collection**. Check Home, Cards, Albums and People. Open a card. Exit the sample collection.
3. Check Google sign-in and the return to the app. Sign out. Check native Apple sign-in. Test email codes and password sign-in on separate test accounts. Check that the second account cannot see the first collection.
4. On Home, tap the center plus button. Scan a test card with the camera. Import another image. Adjust the corners, save, close the app and reopen the saved draft. Check that the images match.
5. Edit the card, mark it as a favorite, assign a person and add it to an album. Check each change after a fresh launch. Check Cards, Albums, People and Sending lists.
6. Enable planner reminders. Allow notifications. Confirm registration without printing the token. Check delivery on the locked phone. Open the alert and check the destination. Check cancellation and sign-out.
7. Test account deletion only with a disposable account. Check that its session, stored scans and reminders are gone. Verify Apple authorization revocation for an Apple-linked test account.
8. Test the dedicated App Review account on a fresh install. Check that it can access the full app without access to a private inbox.

Record the device, OS, commit and result for each step. Keep the distribution build on hold until the phone test is complete.

## Compare onboarding before sign-in

For a development copy, set `EXPO_PUBLIC_COMPARE_TOURS=1` when bundling the app. Leave this unset in production. The comparison screen appears when signed out. A skips the trial offer. B skips the example card and displays a simulated trial offer after album selection. No purchase takes place. Survey answers are temporary. Child profiles you add will be saved in Albums after sign-in. Use test names.

Check that Get started opens “Less clutter. All the memories.” Next opens the founder’s note. Check the progress dots from welcome to account creation. Back moves the active dot back one step. Enter a first name or nickname, answer the two questions and continue to album selection. Test Continue with and without selected albums. A should open the example card. In test mode, B opens a review layout before the trial offer. Check that the only forward action is the trial preview. Back returns to reviews, then album selection. Normal installations skip the review screen until approved quotes are available. A shows the privacy screen before account creation. In B, the trial button opens account creation directly. Android Back returns to the paywall. Select Test another onboarding before signing in to switch versions. The Sign in shortcut on the welcome page opens existing account login. A new installation assigns A or B with equal probability. It keeps the same version on restart and remembers reaching the account step. Manual walkthroughs do not send experiment events.

Run `node preview/work/qa/iphone-tour.cjs` with playwright-core and its matching WebKit installed. This checks the walkthrough and its handoff to the app. Check actual sign-up and sign-in on the phone.

## Android Back and iPhone edge swipe

- On Android, test the system Back button and the system Back gesture. On iPhone, swipe right from the left edge.
- Go back from both walkthroughs. Close the sample card and check that the example step stays open. Check that the selected albums and name survive going back.
- On Android, dismiss the keyboard, then go back from verification to email entry, sign-in choices and the prior walkthrough step. Exit the sample collection and check that the original form is still there.
- Open a card from an album. Zoom in and go back to the card, then the album and the album list. Back from search clears the query first.
- Go back from a child picker, cover editor, sending list and settings. Check that a confirmation closes before its parent. On Android, try Keep editing before discarding a changed cover.
- Check that Back cancels a photo removal and preserves an unsaved scan at the discard prompt. On Android, Back from the main Home screen should follow normal system navigation.
