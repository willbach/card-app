// Keep server responses, provider messages and transport details out of the UI.
function requestMessage(status:number){
  switch(status){
    case 0:return 'We couldn’t connect. Check your internet connection and try again.';
    case 400:case 422:return 'Check the details you entered and try again.';
    case 401:return 'Please sign in again to continue.';
    case 403:return 'You don’t have access to this item.';
    case 404:case 410:return 'We couldn’t find this item. It may have been removed.';
    case 408:case 504:return 'This is taking longer than usual. Please try again.';
    case 409:return 'We couldn’t save this change. Check for updates and try again.';
    case 413:return 'This upload is too large. Try a smaller photo.';
    case 415:return 'Try a different photo in JPEG or PNG format.';
    case 429:return 'Please wait a moment before trying again.';
    default:return 'Fold & Keep is having trouble right now. Please try again in a few minutes.';
  }
}

export class ApiError extends Error {
  readonly status:number;
  constructor(status:number){
    super(requestMessage(status));
    this.status=status;
  }
}

export function userMessage(error:unknown,fallback:string){
  return error instanceof ApiError ? requestMessage(error.status) : fallback;
}

export function signInMessage(error:unknown,fallback:string){
  const failure=error as {errors?:{code?:string}[];code?:string;status?:number}|null;
  switch(failure?.errors?.[0]?.code??failure?.code){
    case 'form_code_incorrect':return 'That code didn’t match. Check the email and try again.';
    case 'verification_expired':case 'form_code_expired':return 'This code has expired. Request a new one.';
    case 'form_identifier_exists':return 'This email already has an account. Sign in instead.';
    case 'form_identifier_not_found':case 'form_password_incorrect':
      return 'Check your sign-in details and try again.';
    case 'form_param_format_invalid':return 'Check your email address and try again.';
    case 'form_password_pwned':case 'form_password_validation_failed':
    case 'form_password_length_too_short':return 'Choose a longer, unique password.';
    case 'too_many_requests':return requestMessage(429);
    case 'network_error':return requestMessage(0);
  }
  const status=failure?.status;
  if(typeof status==='number' && (status===0||status===429||status>=500))return requestMessage(status);
  return fallback;
}
