interface Props {
  /** What could not be loaded, as a heading: "The problem could not be loaded". */
  title: string;
  /** What went wrong, as the browser reports it. */
  message: string;
}

/**
 * Shown when a part of the site that is fetched on demand (a track's problems)
 * did not arrive. The way out is to reload the page: a browser that failed to
 * fetch a script will not fetch it again for the same page.
 */
export function ReloadNotice({ title, message }: Props) {
  return (
    <div className="limit" role="alert">
      <h2>{title}</h2>
      <p>This usually means the connection dropped. Reloading the page tries again.</p>
      <p className="muted">{message}</p>
      <div className="button-row">
        <button type="button" className="button primary" onClick={() => window.location.reload()}>
          Reload the page
        </button>
      </div>
    </div>
  );
}
