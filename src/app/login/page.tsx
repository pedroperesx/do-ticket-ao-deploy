import type { Metadata } from 'next'
import { Alert } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { LoginForm } from './login-form'

export const metadata: Metadata = { title: 'Entrar | Controle de acesso' }

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const passwordChanged = params['senha-alterada'] === '1'

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-6">
      <Card>
        <CardHeader>
          <CardTitle>Entrar</CardTitle>
          <CardDescription>Use o seu e-mail e a sua senha de acesso.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {passwordChanged ? (
            <Alert variant="success">Senha alterada. Entre com a nova senha.</Alert>
          ) : null}
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  )
}
