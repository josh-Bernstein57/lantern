import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import React, { type FC, useEffect, useRef } from 'react';

import globalize from 'lib/globalize';

interface LoadMoreProps {
    hasMore: boolean;
    isLoading: boolean;
    onLoadMore: () => void;
}

/** Fetch more when the end of the list is this close, so it's usually there before anyone sees the end. */
const AHEAD = '1500px';

/** Goes after a long list: asks for more as its end comes near. */
const LoadMore: FC<LoadMoreProps> = ({ hasMore, isLoading, onLoadMore }) => {
    const ref = useRef<HTMLDivElement>(null);

    // Watches anew after each fetch: if the end is still near (a tall screen), it asks again
    useEffect(() => {
        const end = ref.current;
        if (!end || !hasMore || isLoading) return;
        const observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) onLoadMore();
        }, { rootMargin: `${AHEAD} 0px` });
        observer.observe(end);
        return () => observer.disconnect();
    }, [ hasMore, isLoading, onLoadMore ]);

    if (!hasMore) return null;
    return (
        <Box ref={ref} sx={{ display: 'flex', justifyContent: 'center', width: '100%', py: '32px', minHeight: 40 }}>
            {isLoading && <CircularProgress size={32} aria-label={globalize.translate('Loading')} />}
        </Box>
    );
};

export default LoadMore;
