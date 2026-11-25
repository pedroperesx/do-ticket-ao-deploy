import Link from 'next/link'

export default function Forbidden() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Acesso negado</h1>
      <p className="text-slate-600">Você não tem permissão para acessar esta página.</p>
      <Link href="/painel" className="font-medium text-slate-900 underline underline-offset-4">
        Voltar ao painel
      </Link>
    </main>
  )
}
