import type { Metadata } from 'next'
import { SignOutButton } from '@/components/sign-out-button'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { requireUser } from '@/server/auth/guards'
import { ChangePasswordForm } from './change-password-form'

export const metadata: Metadata = { title: 'Trocar senha | Controle de acesso' }

export default async function TrocarSenhaPage() {
  const user = await requireUser({ allowPendingPasswordChange: true })

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <div className="flex justify-end">
        <SignOutButton />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Trocar senha</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {user.mustChangePassword ? <Alert>Defina uma nova senha para continuar.</Alert> : null}
          <ChangePasswordForm />
        </CardContent>
      </Card>
    </main>
  )
}
