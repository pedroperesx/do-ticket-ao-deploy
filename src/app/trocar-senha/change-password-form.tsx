'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { changePasswordAction, type ChangePasswordState } from './actions'

const initialState: ChangePasswordState = {}

const FIELDS = [
  { name: 'currentPassword', label: 'Senha atual', autoComplete: 'current-password' },
  { name: 'newPassword', label: 'Nova senha', autoComplete: 'new-password' },
  { name: 'confirmPassword', label: 'Confirmar nova senha', autoComplete: 'new-password' },
] as const

export function ChangePasswordForm() {
  const [state, formAction, pending] = useActionState(changePasswordAction, initialState)

  return (
    <form action={formAction} className="flex flex-col gap-4" noValidate>
      {FIELDS.map((field) => {
        const error = state.fieldErrors?.[field.name]
        return (
          <div key={field.name} className="flex flex-col gap-2">
            <Label htmlFor={field.name}>{field.label}</Label>
            <Input
              id={field.name}
              name={field.name}
              type="password"
              autoComplete={field.autoComplete}
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? `${field.name}-error` : undefined}
            />
            {error ? (
              <p id={`${field.name}-error`} className="text-sm text-red-700">
                {error}
              </p>
            ) : null}
          </div>
        )
      })}
      <p className="text-xs text-slate-500">A nova senha deve ter entre 12 e 128 caracteres.</p>
      <Button type="submit" disabled={pending}>
        {pending ? 'Salvando…' : 'Trocar senha'}
      </Button>
    </form>
  )
}
