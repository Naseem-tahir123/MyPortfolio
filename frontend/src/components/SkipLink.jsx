/** First focusable element on the page: jumps keyboard users past the navbar to #main. */
const SkipLink = ({ target = 'main' }) => {
    const onClick = (event) => {
        const el = document.getElementById(target);
        if (!el) return;
        event.preventDefault();
        el.focus();
        el.scrollIntoView();
    };

    return (
        <a
            href={`#${target}`}
            onClick={onClick}
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-accent focus:px-4 focus:py-2 focus:font-medium focus:text-on-accent"
        >
            Skip to content
        </a>
    );
};

export default SkipLink;
