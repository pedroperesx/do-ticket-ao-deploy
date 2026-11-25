import type { Metadata } from 'next'
import Link from 'next/link'
import { SignOutButton } from '@/components/sign-out-button'
import { buttonVariants } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { requireUser } from '@/server/auth/guards'

export const metadata: Metadata = { title: 'Painel | Controle de acesso' }

const ROLE_LABELS = { admin: 'Administrador', member: 'Membro' } as const

export default async function PainelPage() {
  const user = await requireUser()

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <span className="text-sm text-slate-600">Controle de acesso</span>
        <SignOutButton />
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Olá, {user.name}</CardTitle>
          <CardDescription>Perfil: {ROLE_LABELS[user.role]}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <p className="text-sm text-slate-700">Boas-vindas ao sistema interno.</p>
          {user.role === 'admin' ? (
            <Link href="/admin/usuarios" className={buttonVariants({ className: 'self-start' })}>
              Administração de usuários
            </Link>
          ) : null}
        </CardContent>
      </Card>
    </main>
  )
}
