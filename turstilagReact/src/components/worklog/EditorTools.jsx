// The tool buttons at the top of the stinettverk, turrute and eiendom editors. `tools` are { kind, label }, `icons`
// svg markup by kind.
export default function EditorTools({ tools, icons, active, disabled, onPick }) {
  return (
    <div className="wl-pad wl-editor-tools" role="group" aria-label="Verktøy">
      {tools.map((tool) => (
        <button
          key={tool.kind}
          type="button"
          className={active === tool.kind ? 'on' : ''}
          aria-pressed={active === tool.kind}
          disabled={disabled}
          onClick={() => onPick(tool.kind)}
        >
          <span className="wl-ico" dangerouslySetInnerHTML={{ __html: icons[tool.kind] }} />{tool.label}
        </button>
      ))}
    </div>
  )
}
