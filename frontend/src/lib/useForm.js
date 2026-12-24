import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';

/** Keeps form values, sends them, and shows the server's message under the right field. */
export function useForm({ initial, submit, onSuccess, check }) {
  const [values, setValues] = useState(initial);
  const [localErrors, setLocalErrors] = useState({});
  const formRef = useRef(null);
  const focusFirstError = () =>
    // Wait for the messages to be drawn, then move to the first one.
    setTimeout(() => formRef.current?.querySelector('[aria-invalid="true"]')?.focus());
  const mutation = useMutation({ mutationFn: submit, onSuccess, onError: focusFirstError });

  const fieldErrors = { ...mutation.error?.fields, ...localErrors };
  const hasFieldErrors = Object.keys(mutation.error?.fields ?? {}).length > 0;

  return {
    values,
    set: (name, value) => {
      setValues((old) => ({ ...old, [name]: value }));
      setLocalErrors((old) => ({ ...old, [name]: undefined }));
    },
    field: (name) => ({
      value: values[name],
      error: fieldErrors[name],
      onChange: (event) => {
        setValues((old) => ({ ...old, [name]: event.target.value }));
        setLocalErrors((old) => ({ ...old, [name]: undefined }));
      },
    }),
    formProps: {
      ref: formRef,
      noValidate: true,
      onSubmit: (event) => {
        event.preventDefault();
        if (mutation.isPending) return;
        const problems = check?.(values) ?? {};
        setLocalErrors(problems);
        if (Object.keys(problems).length) {
          mutation.reset();
          focusFirstError();
        } else mutation.mutate(values);
      },
    },
    // Shown above the button when the problem is not about one field.
    message: mutation.error && !hasFieldErrors ? mutation.error.message : null,
    busy: mutation.isPending,
  };
}

export function required(labels) {
  return (values) =>
    Object.fromEntries(
      Object.entries(labels)
        .filter(([name]) => !String(values[name] ?? '').trim())
        .map(([name, message]) => [name, message]),
    );
}
