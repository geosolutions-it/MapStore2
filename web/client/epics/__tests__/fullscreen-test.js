
/**
 * Copyright 2017, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import expect from 'expect';

import configureMockStore from 'redux-mock-store';
import Rx from 'rxjs';
import { createEpicMiddleware, combineEpics } from 'redux-observable';
import { toggleFullscreen } from '../../actions/fullscreen';
import { setControlProperty } from '../../actions/controls';
import screenfull from 'screenfull';
import { toggleFullscreenEpic } from '../fullscreen';
const rootEpic = combineEpics(toggleFullscreenEpic);

describe('fullscreen Epics', () => {
    let store;
    let epicMiddleware;
    let requestSpy;
    let exitSpy;
    beforeEach((done) => {
        epicMiddleware = createEpicMiddleware(rootEpic);
        store = configureMockStore([epicMiddleware])();
        document.body.innerHTML = '<div id="container"></div>';
        // the browser allows fullscreen only after a user gesture
        requestSpy = expect.spyOn(screenfull, 'request').andReturn(Promise.resolve());
        exitSpy = expect.spyOn(screenfull, 'exit').andReturn(Promise.resolve());
        setTimeout(done);
    });

    afterEach((done) => {
        // stops the epic, that otherwise keeps listening to the events of document and window
        epicMiddleware.replaceEpic(() => Rx.Observable.empty());
        expect.restoreSpies();
        document.body.innerHTML = '';
        setTimeout(done);
    });

    it('produces the fullscreen epic', () => {
        store.dispatch(toggleFullscreen(true, "html"));

        expect(requestSpy.calls.length).toBe(1);
        expect(requestSpy.calls[0].arguments[0]).toBe(document.querySelector("html"));
        const actions = store.getActions();
        expect(actions.length).toBe(2);
        expect(actions[1]).toEqual(setControlProperty("fullscreen", "enabled", true));

        // emulate user exit by hitting esc
        document.dispatchEvent(new Event(screenfull.raw.fullscreenchange));
        const newActions = store.getActions();
        expect(newActions.length).toBe(3);
        expect(newActions[2]).toEqual(setControlProperty("fullscreen", "enabled", false));
        expect(exitSpy).toNotHaveBeenCalled();
    });

    it('exits the fullscreen when disabled', () => {
        store.dispatch(toggleFullscreen(false, "html"));

        expect(exitSpy.calls.length).toBe(1);
        expect(requestSpy).toNotHaveBeenCalled();
        const actions = store.getActions();
        expect(actions.length).toBe(2);
        expect(actions[1]).toEqual(setControlProperty("fullscreen", "enabled", false));
    });
});
