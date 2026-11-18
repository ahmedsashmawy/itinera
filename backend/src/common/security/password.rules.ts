import { AppError } from '../errors/app-error';

/** ACC-01 / PLAN.md section 6: at least 8 characters, one letter and one digit. */
export const PASSWORD_PATTERN = /^(?=.*[A-Za-z])(?=.*\d)[\s\S]{8,}$/;
export const PASSWORD_MESSAGE = 'Password must be at least 8 characters and include a letter and a digit.';
export const PASSWORD_MAX_LENGTH = 128;

export function passwordMeetsRule(password: string): boolean {
  return typeof password === 'string' && password.length <= PASSWORD_MAX_LENGTH && PASSWORD_PATTERN.test(password);
}

export function assertPasswordRule(password: string, field = 'password'): void {
  if (!passwordMeetsRule(password)) {
    throw new AppError('VALIDATION_FAILED', 'The password does not meet the rules.', [
      { field, issue: PASSWORD_MESSAGE },
    ]);
  }
}