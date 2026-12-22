# iPhone test before distribution

Use a development copy with the personal team and the production service. Use test card images. Saved scans can upload during editing. Keep credentials, verification codes and push tokens out of logs.

1. Launch from the icon. Check the sign-in screen. Close the app and open it again.
2. Select **Explore the sample collection**. Check Home, Memories, Albums and People. Open a card. Exit the sample collection.
3. Check Google sign-in and the return to the app. Sign out. Check native Apple sign-in. Test email codes and password sign-in on separate test accounts. Check that the second account cannot see the first collection.
4. On Home, tap the center plus button. Scan a test card with the camera. Import another image. Adjust the corners, save, close the app and reopen the saved draft. Check that the images match.
5. Edit the card, mark it as a favorite, assign a person and add it to an album. Check each change after a fresh launch. Check Memories, Albums, People and Sending lists.
6. Enable planner reminders. Allow notifications. Confirm registration without printing the token. Check delivery on the locked phone. Open the alert and check the destination. Check cancellation and sign-out.
7. Test account deletion only with a disposable account. Check that its session, stored scans and reminders are gone. Verify Apple authorization revocation for an Apple-linked test account.
8. Test the dedicated App Review account on a fresh install. Check that it can access the full app without access to a private inbox.

Record the device, OS, commit and result for each step. Keep the distribution build on hold until the phone test is complete.

## Compare onboarding before sign-in

Set `EXPO_PUBLIC_COMPARE_TOURS=1` for development only. Sign out to see the tour selector. Both tours start with the welcome, introduction and founder’s note. Enter a first name or nickname and check the progress dots. Try selecting cards, artwork and both. Select starter albums, then go back. Check that the selections persist. You can also continue without choosing an album.

Both tours offer a sample card and drawing. The artwork choice puts the drawing first. Open each sample. Back must return to the same example screen. Both tours skip reviews when fewer than three reviews have approval or the request fails. Otherwise check that three to five reviews scroll. A continues to account creation. B opens the paywall first. Neither tour has a separate privacy step. The welcome page has an existing account sign-in shortcut.

Use Test another onboarding before signing in to switch versions. Manual tours do not send experiment events. In production, a new installation assigns A or B with equal probability. It remembers the assignment and reaching the account step.

## Artwork

1. Check that selecting either children's option enables child profiles in Albums after sign-in. Check the Show child profiles switch in Settings.
2. In Albums, add a test profile and an optional birthday. Use the center plus button and choose Artwork. Photograph a drawing or import a landscape photo. Check the original orientation, crop, rotate and add a close-up.
3. Select the artist. Add a date, medium and notes. Save and reopen the artwork from Memories. Check pinch zoom and horizontal swipes. Check that sender and thank-you fields are absent.
4. Save a second drawing with an earlier date. Open Albums, select that child and check Timeline by year and by age. Confirm the order and ages. Restart and check the saved data.

## Purchase tests

Use `EXPO_PUBLIC_SANDBOX_PURCHASES=1` with the comparison flag for Apple sandbox tests on a development-signed iPhone. Leave both flags unset in distribution. Check for the Apple sandbox label. Use a Sandbox Apple Account. Stop if Apple indicates a real charge.

Test cancellation, purchase and Restore purchase on B. In the US storefront verify the standard annual price of $19.99. Test the $4.99 annual promo on a tester with no active subscription. Confirm the product ID and sandbox environment in the development log. Free development codes must skip StoreKit.

For local tests, run `xcodegen generate` from `tests/storekit`. Open the generated PurchaseCheck project and run its tests on an iOS simulator. The fixture creates local transactions for both annual products and checks their entitlements. Only the phone test exercises the Apple sandbox checkout sheet.

Run `node preview/work/qa/iphone-tour.cjs` with playwright-core and its matching WebKit installed. This checks the walkthrough and its handoff to the app. Check actual sign-up and sign-in on the phone.

## Android Back and iPhone edge swipe

- On Android, test the system Back button and the system Back gesture. On iPhone, swipe right from the left edge.
- Go back from both walkthroughs. Close the sample card and check that the example step stays open. Check that the selected albums and name survive going back.
- On Android, dismiss the keyboard, then go back from verification to email entry, sign-in choices and the prior walkthrough step. Exit the sample collection and check that the original form is still there.
- Open a card from an album. Zoom in and go back to the card, then the album and the album list. Back from search clears the query first.
- Go back from a child picker, cover editor, sending list and settings. Check that a confirmation closes before its parent. On Android, try Keep editing before discarding a changed cover.
- Check that Back cancels a photo removal and preserves an unsaved scan at the discard prompt. On Android, Back from the main Home screen should follow normal system navigation.
