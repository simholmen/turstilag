// With fewer than this a list is quicker to look through than to search
const SEARCH_FROM = 8

// Search field above the list of turruter or stinettverk
export default function ListSearch({ count, query, onQuery, placeholder }) {
  if (count < SEARCH_FROM && !query) return null
  return (
    <div className="wl-pad">
      <input type="search" className="wl-input" value={query} onChange={(event) => onQuery(event.target.value)} placeholder={placeholder} aria-label={placeholder} />
    </div>
  )
}
