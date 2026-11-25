import type { Metadata } from 'next'
import Link from 'next/link'
import { SignOutButton } from '@/components/sign-out-button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { requireAdmin } from '@/server/auth/guards'
import { getDb } from '@/server/db'
import { listUsers } from '@/server/users/user-service'
import { CreateUserForm } from './create-user-form'
import { DeactivateButton } from './deactivate-button'

export const metadata: Metadata = { title: 'Usuários | Controle de acesso' }

const ROLE_LABELS = { admin: 'Administrador', member: 'Membro' } as const

const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  timeZone: 'America/Sao_Paulo',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
})

export default async function UsuariosPage() {
  const admin = await requireAdmin()
  const users = await listUsers(await getDb())

  return (
    <main className="mx-auto flex min-h-screen max-w-5xl flex-col gap-6 p-6">
      <header className="flex items-center justify-between">
        <Link href="/painel" className="text-sm text-slate-600 underline underline-offset-4">
          Voltar ao painel
        </Link>
        <SignOutButton />
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Usuários</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-slate-600">
              <tr>
                <th className="py-2 pr-4 font-medium">Nome</th>
                <th className="py-2 pr-4 font-medium">E-mail</th>
                <th className="py-2 pr-4 font-medium">Perfil</th>
                <th className="py-2 pr-4 font-medium">Situação</th>
                <th className="py-2 pr-4 font-medium">Cadastrado em</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user.id} className="border-b border-slate-100 last:border-0">
                  <td className="py-2 pr-4">{user.name}</td>
                  <td className="py-2 pr-4">{user.email}</td>
                  <td className="py-2 pr-4">{ROLE_LABELS[user.role]}</td>
                  <td className="py-2 pr-4">{user.active ? 'Ativo' : 'Desativado'}</td>
                  <td className="py-2 pr-4">{dateFormat.format(user.createdAt)}</td>
                  <td className="py-2 text-right">
                    {user.active && user.id !== admin.id ? (
                      <DeactivateButton userId={user.id} userName={user.name} />
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Cadastrar usuário</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateUserForm />
        </CardContent>
      </Card>
    </main>
  )
}
