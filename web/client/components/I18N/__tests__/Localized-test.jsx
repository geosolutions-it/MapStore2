/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import expect from 'expect';

import React from 'react';
import ReactDOM from 'react-dom';
import PropTypes from 'prop-types';
import Localized, { flattenMessages } from '../Localized';
import Message from '../Message';
import HTML from '../HTML';

const messages = {
    "testMsg": "my message"
};

const nestedMessages = {
    title: "Title",
    locate: {
        tooltip: "Locate me",
        settings: {
            follow: "Follow"
        }
    },
    "locate.tooltip": "ignored duplicate",
    footer: {
        text: "Footer"
    }
};

const flatNestedMessages = {
    "title": "Title",
    "locate.tooltip": "Locate me",
    "locate.settings.follow": "Follow",
    "footer.text": "Footer"
};

// exposes the messages provided by IntlProvider to its children
class IntlMessagesReader extends React.Component {
    static propTypes = {
        onRender: PropTypes.func
    };
    static contextTypes = {
        intl: PropTypes.object
    };
    render() {
        this.props.onRender(this.context.intl.messages);
        return null;
    }
}

describe('Test the localization support HOC', () => {
    beforeEach((done) => {
        document.body.innerHTML = '<div id="container"></div>';
        setTimeout(done);
    });

    afterEach((done) => {
        ReactDOM.unmountComponentAtNode(document.getElementById("container"));
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('localizes wrapped Message component', () => {
        var localized = ReactDOM.render(
            <Localized locale="it-IT" messages={messages}>
                {() => <Message msgId="testMsg"/> }
            </Localized>
            , document.getElementById("container"));
        var dom = ReactDOM.findDOMNode(localized);
        expect(dom).toExist();
        expect(dom.innerHTML).toBe("my message");
    });

    it('correctly sets the document language', () => {
        ReactDOM.render(
            <Localized locale="it-IT" messages={messages}>
                {() => <Message msgId="testMsg"/> }
            </Localized>
            , document.getElementById("container"));
        expect(document.documentElement.lang).toBe("it-IT");
        ReactDOM.render(
            <Localized locale="de-DE" messages={messages}>
                {() => <Message msgId="testMsg"/> }
            </Localized>
            , document.getElementById("container"));
        expect(document.documentElement.lang).toBe("de-DE");
    });

    it('localizes wrapped HTML component', () => {
        var localized = ReactDOM.render(
            <Localized locale="it-IT" messages={messages}>
                {() => <HTML msgId="testMsg"/> }
            </Localized>
            , document.getElementById("container"));
        var dom = ReactDOM.findDOMNode(localized);
        expect(dom).toExist();
        expect(dom.innerHTML).toBe("my message");
    });

    it('tests localized component without messages', () => {
        var localized = ReactDOM.render(
            <Localized locale="it-IT">
                {() => <HTML msgId="testMsg"/> }
            </Localized>
            , document.getElementById("container"));
        var dom = ReactDOM.findDOMNode(localized);
        expect(dom).toNotExist();
    });

    it('renders a loading error', () => {
        var localized = ReactDOM.render(<Localized loadingError="loadingError" />, document.getElementById("container"));
        var dom = ReactDOM.findDOMNode(localized);
        expect(dom).toExist();
        expect(dom.className.indexOf("loading-locale-error")).toNotBe(-1);
    });

    it('flattenMessages returns dot separated keys for nested messages', () => {
        expect(flattenMessages(nestedMessages)).toEqual(flatNestedMessages);
        expect(flattenMessages({})).toEqual({});
    });

    it('flattenMessages prepends the prefix to every key', () => {
        expect(flattenMessages(nestedMessages.locate, 'locate.')).toEqual({
            "locate.tooltip": "Locate me",
            "locate.settings.follow": "Follow"
        });
    });

    it('flattenMessages keeps the first entry found for a duplicated key', () => {
        expect(flattenMessages({ "a.b": "flat", a: { b: "nested" } })).toEqual({ "a.b": "flat" });
        expect(flattenMessages({ a: { b: "nested" }, "a.b": "flat" })).toEqual({ "a.b": "nested" });
    });

    it('provides flat messages to IntlProvider', () => {
        const rendered = [];
        ReactDOM.render(
            <Localized locale="it-IT" messages={nestedMessages}>
                <IntlMessagesReader onRender={(intlMessages) => rendered.push(intlMessages)}/>
            </Localized>
            , document.getElementById("container"));
        expect(rendered.length).toBe(1);
        expect(rendered[0]).toEqual(flatNestedMessages);
    });

    it('flattens messages again only when the messages object changes', () => {
        const rendered = [];
        const render = (msgs) => ReactDOM.render(
            <Localized locale="it-IT" messages={msgs}>
                <IntlMessagesReader onRender={(intlMessages) => rendered.push(intlMessages)}/>
            </Localized>
            , document.getElementById("container"));
        render(nestedMessages);
        render(nestedMessages);
        expect(rendered.length).toBe(2);
        expect(rendered[1]).toBe(rendered[0]);
        render({ title: "New title", footer: { text: "New footer" } });
        expect(rendered.length).toBe(3);
        expect(rendered[2]).toNotBe(rendered[0]);
        expect(rendered[2]).toEqual({ "title": "New title", "footer.text": "New footer" });
    });
});
