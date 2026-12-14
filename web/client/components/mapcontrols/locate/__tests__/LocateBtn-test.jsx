/**
 * Copyright 2015-2016, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';
import React from 'react';
import ReactDOM from 'react-dom';
import ReactTestUtils from 'react-dom/test-utils';

import LocateBtn from '../LocateBtn';
import Localized from '../../../I18N/Localized';
import english from '../../../../translations/data.en-US.json';

// only the keys the button reads: Localized flattens the whole messages object on every render
const messages = {locate: english.messages.locate};

describe("test the Locate Button", () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.body);
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('test default properties', () => {
        const tb = ReactDOM.render(<LocateBtn locate="DISABLED" />, document.getElementById("container"));
        expect(tb).toExist();

        const tbNode = ReactDOM.findDOMNode(tb);
        expect(tbNode).toExist();
        expect(tbNode.id).toBe("locate-btn");

        const icons = tbNode.getElementsByTagName('span');
        expect(icons.length).toBe(1);

        expect(tbNode.className.indexOf('default') >= 0).toBe(true);
        expect(tbNode.className.indexOf('success') === -1).toBe(true);
        expect(tbNode.innerHTML).toExist();
    });

    it('test button state', () => {
        const tb = ReactDOM.render(<LocateBtn locate="FOLLOWING"/>, document.getElementById("container"));
        expect(tb).toExist();

        const tbNode = ReactDOM.findDOMNode(tb);

        expect(tbNode.className.indexOf('default') === -1).toBe(true);
        expect(tbNode.className.indexOf('success') >= 0).toBe(true);
    });

    it('test click handler', () => {
        const testHandlers = {
            onClick: (pressed) => {return pressed; }
        };
        const spy = expect.spyOn(testHandlers, 'onClick');
        const tb = ReactDOM.render(<LocateBtn locate="ENABLED" onClick={testHandlers.onClick}/>, document.getElementById("container"));

        const tbNode = ReactDOM.findDOMNode(tb);
        tbNode.click();

        expect(spy.calls.length).toEqual(1);
        expect(spy.calls[0].arguments).toEqual(["FOLLOWING"]);
        expect(tbNode.className.indexOf('default') === -1).toBe(true);
        expect(tbNode.className.indexOf('success') >= 0).toBe(true);
    });

    it('test permission denied state', () => {
        const component = ReactDOM.render(<LocateBtn locate="PERMISSION_DENIED"/>,
            document.getElementById("container"));
        expect(component).toExist();
        // check if the button was correctly disabled
        const button = ReactTestUtils.findRenderedDOMComponentWithTag(component, "button");
        expect(button).toExist();
        expect(button.classList.contains('disabled')).toEqual(true);
    });

    it('sets a localized aria-label that follows the locate state', () => {
        const render = (props) => ReactDOM.render(
            <Localized locale={english.locale} messages={messages}>
                <LocateBtn {...props}/>
            </Localized>,
            document.getElementById("container"));
        const getLabel = () => document.getElementById('locate-btn').getAttribute('aria-label');

        render({locate: 'DISABLED'});
        expect(getLabel()).toBe('Show my position');
        render({locate: 'FOLLOWING'});
        expect(getLabel()).toBe('Stop showing my position');
        render({locate: 'LOCATING'});
        expect(getLabel()).toBe('Show my position');
        render({locate: 'ENABLED', tooltip: 'locate.tooltipDeactivate'});
        expect(getLabel()).toBe('Stop showing my position');
        render({locate: 'ENABLED', 'aria-label': 'Custom label'});
        expect(getLabel()).toBe('Custom label');
    });

    it('uses a tooltip id based on the button id', () => {
        ReactDOM.render(
            <Localized locale={english.locale} messages={messages}>
                <LocateBtn locate="ENABLED" tooltip="locate.tooltip"/>
            </Localized>,
            document.getElementById("container"));
        const button = document.getElementById('locate-btn');
        expect(document.querySelectorAll('[role="tooltip"]').length).toBe(0);

        ReactTestUtils.Simulate.mouseOver(button);

        const tooltips = [...document.querySelectorAll('[role="tooltip"]')];
        expect(tooltips.map(({id, textContent}) => [id, textContent])).toEqual([
            ['locate-btn-tooltip', 'Show my position']
        ]);
        expect(button.getAttribute('aria-describedby')).toBe('locate-btn-tooltip');
    });
});
