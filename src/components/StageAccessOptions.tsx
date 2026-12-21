export function StageAccessOptions({ requiresQr, usesTables, qrLocked, onChange }: {
  requiresQr?: boolean
  usesTables?: boolean
  qrLocked: boolean
  onChange: (key: 'requiresQr' | 'usesTables', value: boolean) => void
}) {
  return (
    <fieldset className="space-y-3 rounded-xl border border-[#eadfe1] bg-white p-4 sm:col-span-2">
      <legend className="px-1 text-sm font-semibold text-[#5e4348]">Accueil des invités</legend>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={Boolean(requiresQr)} disabled={qrLocked} onChange={(e) => onChange('requiresQr', e.target.checked)} />
        <span><b>Contrôle par QR code</b><span className="block text-xs text-[#7b6e71]">Scanner les invitations à cette cérémonie.</span>
          {qrLocked && <span className="block text-xs text-[#9d1a27]">Activez une autre cérémonie avant de désactiver celle-ci.</span>}</span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" checked={Boolean(usesTables)} onChange={(e) => onChange('usesTables', e.target.checked)} />
        <span><b>Tables ou bancs spécifiques</b><span className="block text-xs text-[#7b6e71]">Attribuer une place à chaque invité pour cette cérémonie.</span></span>
      </label>
    </fieldset>
  )
}
