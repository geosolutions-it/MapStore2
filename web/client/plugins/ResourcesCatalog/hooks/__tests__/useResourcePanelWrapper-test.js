/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import ReactDOM from 'react-dom';
import useResourcePanelWrapper from '../useResourcePanelWrapper';
import expect from 'expect';
import { act } from 'react-dom/test-utils';
import { waitFor } from '@testing-library/react';

const Component = (props) => {
    const {
        stickyTop,
        stickyBottom
    } = useResourcePanelWrapper(props);
    return <div id="component" style={{ top: stickyTop, bottom: stickyBottom }} />;
};

describe('useResourcePanelWrapper', () => {
    const render = (props = {}, children) => {
        act(() => {
            ReactDOM.render(<div>{children}<Component {...props} /></div>, document.getElementById('container'));
        });
    };
    const expectOffsets = (top, bottom = 0) => {
        const component = document.querySelector('#component');
        expect(component.style.top).toBe(`${top}px`);
        expect(component.style.bottom).toBe(`${bottom}px`);
    };

    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        window.scrollTo(0, 0);
        expect.restoreSpies();
        setTimeout(done);
    });
    it('should apply top and bottom styles to the component based on the existing header, navbar and footer components', () => {
        act(() => {
            ReactDOM.render(
                <div style={{ position: 'relative', height: 500 }}>
                    <div id="header" style={{ position: 'fixed', top: 0, left: 0, height: 30 }}></div>
                    <div id="navbar" style={{ position: 'fixed', top: 30, left: 0, height: 30 }}></div>
                    <Component
                        headerNodeSelector="#header"
                        navbarNodeSelector="#navbar"
                        footerNodeSelector="#footer"
                        active
                    />
                    <div id="footer" style={{ position: 'fixed', bottom: 0, left: 0, height: 30 }}></div>
                </div>, document.getElementById("container"));
        });
        const componentNode = document.querySelector('#component');
        expect(componentNode.style.top).toBe('60px');
        expect(componentNode.style.bottom).toBe('30px');
    });

    it('should use zero offsets without matching layout nodes', () => {
        render({ active: true, headerNodeSelector: '#missing', footerNodeSelector: '#missing-footer' });
        expectOffsets(0);
    });

    it('should not compute offsets when inactive', () => {
        render({ headerNodeSelector: '#header' }, <div id="header" style={{ position: 'fixed', top: 0, height: 50 }} />);
        expectOffsets(0);
    });

    it('should use visible edges without double counting overlapping header and navbar', () => {
        render({ active: true, headerNodeSelector: '#header', navbarNodeSelector: '#navbar' }, <div>
            <div id="header" style={{ position: 'fixed', top: 0, height: 80 }} />
            <div id="navbar" style={{ position: 'fixed', top: 20, height: 30 }} />
        </div>);
        expectOffsets(80);
    });

    it('should update when an asynchronously loaded header changes size', async() => {
        render({ active: true, headerNodeSelector: '#header' }, <div id="header" style={{ position: 'fixed', top: 0, height: 0 }} />);
        expectOffsets(0);
        document.querySelector('#header').style.height = '90px';
        await waitFor(() => expectOffsets(90));
    });

    it('should update when the navbar and footer change size', async() => {
        render({ active: true, navbarNodeSelector: '#navbar', footerNodeSelector: '#footer' }, <div>
            <div id="navbar" style={{ position: 'fixed', top: 80, height: 30 }} />
            <div id="footer" style={{ position: 'fixed', bottom: 0, height: 30 }} />
        </div>);
        expectOffsets(110, 30);
        document.querySelector('#navbar').style.height = '60px';
        document.querySelector('#footer').style.height = '50px';
        await waitFor(() => expectOffsets(140, 50));
    });

    it('should find layout nodes added after mount', async() => {
        render({ active: true, headerNodeSelector: '#header', navbarNodeSelector: '#navbar', footerNodeSelector: '#footer' });
        expectOffsets(0);
        const layout = document.createElement('div');
        layout.innerHTML = '<div id="header" style="position: fixed; top: 0; height: 80px"></div>'
            + '<div id="navbar" style="position: fixed; top: 80px; height: 30px"></div>'
            + '<div id="footer" style="position: fixed; bottom: 0; height: 40px"></div>';
        document.body.appendChild(layout);
        await waitFor(() => expectOffsets(110, 40));
        document.querySelector('#header').style.height = '120px';
        await waitFor(() => expectOffsets(120, 40));
    });

    it('should follow layout nodes when replaced or removed', async() => {
        render({ active: true, headerNodeSelector: '#header' }, <div id="header" style={{ position: 'fixed', top: 0, height: 30 }} />);
        expectOffsets(30);
        const replacement = document.createElement('div');
        replacement.id = 'header';
        replacement.style.cssText = 'position: fixed; top: 0; height: 80px';
        document.querySelector('#header').replaceWith(replacement);
        await waitFor(() => expectOffsets(80));
        replacement.remove();
        await waitFor(() => expectOffsets(0));
    });

    it('should follow the visible edge of a header as the page scrolls', async() => {
        render({ active: true, headerNodeSelector: '#header' }, <div>
            <div id="header" style={{ height: 80 }} />
            <div style={{ height: 3000 }} />
        </div>);
        const initialTop = parseFloat(document.querySelector('#component').style.top);
        expect(initialTop > 0).toBe(true);
        window.scrollTo(0, 20);
        await waitFor(() => expectOffsets(initialTop - 20));
        window.scrollTo(0, 1000);
        await waitFor(() => expectOffsets(0));
        window.scrollTo(0, 0);
        await waitFor(() => expectOffsets(initialTop));
    });

    it('should follow headers scrolled inside a container', async() => {
        render({ active: true, headerNodeSelector: '#header' }, <div id="scroller" style={{ position: 'fixed', top: 0, width: 200, height: 200, overflow: 'auto' }}>
            <div id="header" style={{ height: 80 }} />
            <div style={{ height: 3000 }} />
        </div>);
        expectOffsets(80);
        document.querySelector('#scroller').scrollTop = 30;
        await waitFor(() => expectOffsets(50));
    });

    it('should reserve only the visible part of the footer', () => {
        render({ active: true, footerNodeSelector: '#footer' }, <div id="footer" style={{ position: 'fixed', bottom: -20, height: 50 }} />);
        expectOffsets(0, 30);
    });

    it('should ignore hidden and offscreen layout nodes', async() => {
        render({ active: true, headerNodeSelector: '#header', navbarNodeSelector: '#navbar', footerNodeSelector: '#footer' }, <div>
            <div id="header" style={{ position: 'fixed', top: window.innerHeight + 20, height: 80 }} />
            <div id="navbar" style={{ position: 'fixed', top: 0, height: 30, display: 'none' }} />
            <div id="footer" style={{ position: 'fixed', bottom: 0, height: 50, display: 'none' }} />
        </div>);
        expectOffsets(0);
        const footer = document.querySelector('#footer');
        footer.style.display = 'block';
        await waitFor(() => expectOffsets(0, 50));
        footer.style.bottom = '-100px';
        window.dispatchEvent(new Event('resize'));
        await waitFor(() => expectOffsets(0));
        footer.style.bottom = `${window.innerHeight + 20}px`;
        window.dispatchEvent(new Event('resize'));
        await act(() => new Promise(resolve => window.requestAnimationFrame(resolve)));
        expectOffsets(0);
    });

    it('should ignore a footer below the page viewport', () => {
        render({ active: true, footerNodeSelector: '#footer' }, <div>
            <div style={{ height: 3000 }} />
            <div id="footer" style={{ height: 30 }} />
        </div>);
        expectOffsets(0);
    });

    it('should recompute offsets when configured selectors change', () => {
        const children = (<div>
            <div id="header" style={{ position: 'fixed', top: 0, height: 30 }} />
            <div id="other-header" style={{ position: 'fixed', top: 0, height: 80 }} />
        </div>);
        render({ active: true, headerNodeSelector: '#header' }, children);
        expectOffsets(30);
        render({ active: true, headerNodeSelector: '#other-header' }, children);
        expectOffsets(80);
        render({ active: true }, children);
        expectOffsets(0);
    });

    it('should update on container and window resize without ResizeObserver', async() => {
        const resizeObserver = window.ResizeObserver;
        window.ResizeObserver = undefined;
        try {
            const children = <div id="header" style={{ position: 'fixed', top: 0, height: 30 }} />;
            render({ active: true, headerNodeSelector: '#header', width: 500, height: 500 }, children);
            expectOffsets(30);
            document.querySelector('#header').style.height = '50px';
            render({ active: true, headerNodeSelector: '#header', width: 600, height: 500 }, children);
            await waitFor(() => expectOffsets(50));
            document.querySelector('#header').style.height = '70px';
            render({ active: true, headerNodeSelector: '#header', width: 600, height: 600 }, children);
            await waitFor(() => expectOffsets(70));
            document.querySelector('#header').style.height = '90px';
            window.dispatchEvent(new Event('resize'));
            await waitFor(() => expectOffsets(90));
        } finally {
            window.ResizeObserver = resizeObserver;
        }
    });

    it('should stop updating when deactivated and recompute when reactivated', async() => {
        const children = <div id="header" style={{ position: 'fixed', top: 0, height: 30 }} />;
        render({ active: true, headerNodeSelector: '#header' }, children);
        expectOffsets(30);
        render({ active: false, headerNodeSelector: '#header' }, children);
        document.querySelector('#header').style.height = '80px';
        window.dispatchEvent(new Event('resize'));
        await act(() => new Promise(resolve => window.requestAnimationFrame(resolve)));
        expectOffsets(30);
        render({ active: true, headerNodeSelector: '#header' }, children);
        expectOffsets(80);
    });

    it('should coalesce updates and clean up listeners, observers and pending work on unmount', async() => {
        render({ active: true });
        await act(() => new Promise(resolve => window.requestAnimationFrame(resolve)));
        const requestFrame = expect.spyOn(window, 'requestAnimationFrame').andReturn(123);
        const cancelFrame = expect.spyOn(window, 'cancelAnimationFrame').andCallThrough();
        const removeListener = expect.spyOn(window, 'removeEventListener').andCallThrough();
        const disconnectResize = expect.spyOn(ResizeObserver.prototype, 'disconnect').andCallThrough();
        const disconnectMutation = expect.spyOn(MutationObserver.prototype, 'disconnect').andCallThrough();
        window.dispatchEvent(new Event('scroll'));
        window.dispatchEvent(new Event('resize'));
        window.dispatchEvent(new Event('scroll'));
        expect(requestFrame.calls.length).toBe(1);
        act(() => ReactDOM.unmountComponentAtNode(document.getElementById('container')));
        expect(cancelFrame).toHaveBeenCalledWith(123);
        expect(disconnectResize).toHaveBeenCalled();
        expect(disconnectMutation).toHaveBeenCalled();
        expect(removeListener.calls.some(({ arguments: args }) => args[0] === 'scroll' && args[2].capture)).toBe(true);
        expect(removeListener.calls.some(({ arguments: args }) => args[0] === 'resize')).toBe(true);
    });
});
