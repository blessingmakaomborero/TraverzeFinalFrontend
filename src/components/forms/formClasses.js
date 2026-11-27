/**
 * Sisonke Travels + @tailwindcss/forms class helpers (strategy: 'class').
 * Keep Inter / WCAG 44–48px via .trv-control in index.css.
 */
export const formInput =
  'form-input trv-control';
export const formSelect =
  'form-select trv-control';
export const formTextarea =
  'form-textarea trv-control';
export const formCheckbox =
  'form-checkbox trv-check';
export const formRadio =
  'form-radio trv-radio';

export function withErr(base, err) {
  return err ? `${base} trv-control--err` : base;
}
