'use client'

import { useActionState, type FormEvent } from 'react'
import { Button } from '@/components/ui/button'
import { deactivateUserAction, type DeactivateUserState } from './actions'

const initialState: DeactivateUserState = {}

export function DeactivateButton({ userId, userName }: { userId: string; userName: string }) {
  const [state, formAction, pending] = useActionState(deactivateUserAction, initialState)

  function confirmDeactivation(event: FormEvent<HTMLFormElement>) {
    if (!window.confirm(`Desativar ${userName}? A pessoa não conseguirá mais entrar.`)) {
      event.preventDefault()
    }
  }

  return (
    <form action={formAction} onSubmit={confirmDeactivation} className="flex flex-col items-end gap-1">
      <input type="hidden" name="targetId" value={userId} />
      <Button type="submit" variant="destructive" size="sm" disabled={pending}>
        Desativar
      </Button>
      {state.error ? <span className="text-xs text-red-700">{state.error}</span> : null}
    </form>
  )
}
