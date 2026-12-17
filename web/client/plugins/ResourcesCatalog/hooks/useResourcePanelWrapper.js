/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { useEffect, useRef, useState } from 'react';

const querySelector = (selector) => selector ? document.querySelector(selector) : null;

/**
 * Compute panel offsets from the visible bottom edge of the header/navbar and top edge of the footer.
 * Update when these nodes resize, are added asynchronously or move on scroll.
 * @param {string} props.headerNodeSelector optional valid query selector for the header in the page, used to set the position of the panel
 * @param {string} props.navbarNodeSelector optional valid query selector for the navbar under the header, used to set the position of the panel
 * @param {string} props.footerNodeSelector optional valid query selector for the footer in the page, used to set the position of the panel
 * @param {number} props.width container width in pixel
 * @param {number} props.height container height in pixel
 * @param {bool} props.active if true it computes the sticky top and bottom
 * @return {object} { stickyTop, stickyBottom }
 */
const useResourcePanelWrapper = ({
    headerNodeSelector,
    navbarNodeSelector,
    footerNodeSelector,
    width,
    height,
    active
}) => {

    const [stickyTop, setStickyTop] = useState(0);
    const [stickyBottom, setStickyBottom] = useState(0);
    const scheduleUpdate = useRef(() => {});

    useEffect(() => {
        if (!active) {
            return () => {};
        }
        const selectors = [headerNodeSelector, navbarNodeSelector, footerNodeSelector];
        let observedNodes = [];
        let frame = null;
        let compute;
        const schedule = () => {
            if (frame === null) {
                frame = window.requestAnimationFrame(compute);
            }
        };
        const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
        // Observe child changes so asynchronously mounted or replaced layout nodes can be found.
        const mutationObserver = new MutationObserver(() => {
            if (selectors.some((selector, index) => querySelector(selector) !== observedNodes[index])) {
                schedule();
            }
        });

        compute = () => {
            frame = null;
            const nodes = selectors.map(querySelector);
            if (resizeObserver && nodes.some((node, index) => node !== observedNodes[index])) {
                resizeObserver.disconnect();
                nodes.forEach(node => node && resizeObserver.observe(node));
            }
            observedNodes = nodes;
            const viewportHeight = window.innerHeight;
            const rects = nodes.map(node => node?.getBoundingClientRect());
            const visible = (rect) => rect && rect.height > 0 && rect.bottom > 0 && rect.top < viewportHeight;
            const [header, navbar, footer] = rects;
            const top = Math.max(0, ...[header, navbar].map(rect => visible(rect) ? Math.min(viewportHeight, rect.bottom) : 0));
            const bottom = visible(footer) ? viewportHeight - Math.max(0, footer.top) : 0;
            setStickyTop(Math.round(top));
            setStickyBottom(Math.round(bottom));
        };

        scheduleUpdate.current = schedule;
        compute();
        mutationObserver.observe(document.body, { childList: true, subtree: true });
        window.addEventListener('scroll', schedule, { capture: true, passive: true });
        window.addEventListener('resize', schedule);
        return () => {
            window.cancelAnimationFrame(frame);
            window.removeEventListener('scroll', schedule, { capture: true });
            window.removeEventListener('resize', schedule);
            resizeObserver?.disconnect();
            mutationObserver.disconnect();
            scheduleUpdate.current = () => {};
        };
    }, [active, headerNodeSelector, navbarNodeSelector, footerNodeSelector]);

    useEffect(() => {
        scheduleUpdate.current();
    }, [width, height]);

    return {
        stickyTop,
        stickyBottom
    };
};

export default useResourcePanelWrapper;
