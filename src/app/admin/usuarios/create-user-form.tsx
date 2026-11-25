'use client'

import { useActionState } from 'react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createUserAction, type CreateUserState } from './actions'

const initialState: CreateUserState = {}

function FieldError({ id, message }: { id: string; message: string | undefined }) {
  return message ? (
    <p id={id} className="text-sm text-red-700">
      {message}
    </p>
  ) : null
}

export function CreateUserForm() {
  const [state, formAction, pending] = useActionState(createUserAction, initialState)
  const errors = state.fieldErrors ?? {}
  const values = state.values
  const formKey = JSON.stringify(values ?? state.message ?? '')

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2" noValidate key={formKey}>
      {state.ok && state.message ? (
        <Alert variant="success" className="sm:col-span-2">
          {state.message}
        </Alert>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="name">Nome</Label>
        <Input id="name" name="name" required maxLength={100} defaultValue={values?.name} aria-invalid={errors.name ? true : undefined} />
        <FieldError id="name-error" message={errors.name} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="new-user-email">E-mail</Label>
        <Input
          id="new-user-email"
          name="email"
          type="email"
          autoComplete="off"
          required
          defaultValue={values?.email}
          aria-invalid={errors.email ? true : undefined}
        />
        <FieldError id="email-error" message={errors.email} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="role">Perfil</Label>
        <select
          id="role"
          name="role"
          defaultValue={values?.role ?? 'member'}
          className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm"
        >
          <option value="member">Membro</option>
          <option value="admin">Administrador</option>
        </select>
        <FieldError id="role-error" message={errors.role} />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="password">Senha provisória</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={errors.password ? true : undefined}
        />
        <FieldError id="password-error" message={errors.password} />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Cadastrando…' : 'Cadastrar usuário'}
        </Button>
      </div>
    </form>
  )
}
