'use client'


export default function FiltroPrecoNegocio({
  precoMax,
}: {
  precoMax: string
}) {
  return (
    <>
      <div style={{ flexBasis: '100%', height: 0 }}></div>
      <label style={{ flex: '0 1 90px' }}>
        Preço máx. (€)
        <input type="number" step="0.01" min="0" name="preco_max" defaultValue={precoMax} />
      </label>
    </>
  )
}
