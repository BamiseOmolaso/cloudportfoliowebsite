import MessagePage from "./MessagePage";

/**
 * Shown when a page crashes. The words are fixed here, not read from the admin, because this has
 * to work when the database does not. It never shows the error itself. Home is a plain link, so it
 * loads the page afresh.
 */
export default function SomethingWrong({ onRetry }: { onRetry: () => void }) {
  return (
    <MessagePage
      title="Something went wrong."
      body="Please try again. If it still doesn't work, come back in a few minutes."
    >
      <button className="btn primary" type="button" onClick={onRetry}>
        Try again
      </button>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a className="btn" href="/">
        Go to Home
      </a>
    </MessagePage>
  );
}
