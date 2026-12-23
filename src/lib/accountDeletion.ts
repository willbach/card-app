export const deletionNotice = 'Your account is being deleted. Please wait a few minutes before creating a new account with the same email, Apple Account or Google account. If it’s still pending, try again later.';

type Actions = {
  request: () => Promise<{accepted:boolean}>;
  notifyAccepted: () => void;
  resetTour: () => Promise<void>;
  signOut: (options:{deleted:true}) => Promise<void>;
};

// Retrying after acceptance must never submit a second deletion request.
// This state belongs only to the current account screen.
export async function finishDeletion(actions:Actions, retrySignOut=false) {
  if (!retrySignOut) {
    try {
      if ((await actions.request()).accepted !== true) return 'unconfirmed';
    } catch {
      return 'unconfirmed';
    }
    // Queue the reset before onboarding can start. Don't hold up session cleanup.
    void actions.resetTour().catch(()=>{});
  }
  try {
    const ending = actions.signOut({deleted:true});
    // Notify in the accepting session, before asynchronous cleanup can switch accounts.
    if (!retrySignOut) actions.notifyAccepted();
    await ending;
    return 'signedOut';
  } catch {
    return 'retrySignOut';
  }
}
