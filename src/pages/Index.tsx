import { Navigate } from 'react-router-dom'

/** A home agora é o Painel Executivo (visão consolidada de Vendas e Projetos). */
export default function Index() {
  return <Navigate to="/dashboard/executivo" replace />
}
