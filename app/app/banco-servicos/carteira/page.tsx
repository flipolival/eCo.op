import { redirect } from 'next/navigation'

// Esta página deixou de existir como duplicado independente: o Banco de
// Boletos e o Banco de Serviços partilham a mesma carteira e o mesmo saldo.
// Mantemos este redirecionamento para não partir marcadores/links antigos.
export default function CarteiraBoletosRedirect() {
  redirect('/banco-boletos/carteira')
}
