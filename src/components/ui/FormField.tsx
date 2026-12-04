import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface FieldWrapperProps {
  label: string;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  children: (id: string, describedBy: string | undefined) => ReactNode;
  className?: string;
}

function FieldWrapper({ label, error, hint, required, children, className = '' }: FieldWrapperProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${error ? 'field--error' : ''} ${className}`}>
      <label htmlFor={id} className="field__label">
        {label}
        {required && <span className="field__required" aria-hidden> *</span>}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p id={`${id}-error`} className="field__error" role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="field__hint">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

type BaseProps = { label: string; error?: string; hint?: ReactNode; className?: string };

export function TextField({ label, error, hint, className, required, ...rest }: BaseProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <FieldWrapper label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <input id={id} className="input" aria-invalid={!!error} aria-describedby={describedBy} required={required} {...rest} />
      )}
    </FieldWrapper>
  );
}

export function TextAreaField({ label, error, hint, className, required, ...rest }: BaseProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <FieldWrapper label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <textarea id={id} className="input input--textarea" aria-invalid={!!error} aria-describedby={describedBy} rows={3} {...rest} />
      )}
    </FieldWrapper>
  );
}

export function SelectField({
  label,
  error,
  hint,
  className,
  required,
  children,
  ...rest
}: BaseProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <FieldWrapper label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <select id={id} className="input input--select" aria-invalid={!!error} aria-describedby={describedBy} {...rest}>
          {children}
        </select>
      )}
    </FieldWrapper>
  );
}

/** Campo numérico con prefijo "$" para precios en COP. */
export function MoneyField({
  label,
  error,
  hint,
  className,
  required,
  value,
  onValueChange,
  ...rest
}: BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: number | '';
  onValueChange: (v: number | '') => void;
}) {
  return (
    <FieldWrapper label={label} error={error} hint={hint} required={required} className={className}>
      {(id, describedBy) => (
        <div className="input-group">
          <span className="input-group__addon">$</span>
          <input
            id={id}
            className="input"
            type="number"
            inputMode="decimal"
            min={0}
            step="50"
            value={value}
            aria-invalid={!!error}
            aria-describedby={describedBy}
            onChange={(e) => onValueChange(e.target.value === '' ? '' : Number(e.target.value))}
            {...rest}
          />
        </div>
      )}
    </FieldWrapper>
  );
}
