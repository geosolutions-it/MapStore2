/*
 * Copyright 2026, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import { generateActionTrigger } from '../epics/jsapi';
import {
    LOGIN_SUCCESS,
    REFRESH_SUCCESS,
    SESSION_VALID,
    LOAD_REQUESTS_RULES,
    UPDATE_REQUESTS_RULES,
    refreshSuccess,
    updateRequestsRules
} from '../actions/security';
import { LOCAL_CONFIG_LOADED } from '../actions/localConfig';

const MASK = '***';

const maskHeaders = (headers) => {
    if (!headers || typeof headers !== 'object') {
        return headers;
    }
    return Object.keys(headers).reduce((acc, key) => ({
        ...acc,
        [key]: MASK
    }), {});
};

const maskRules = (rules) => Array.isArray(rules)
    ? rules.map((rule) => (rule && rule.headers ? { ...rule, headers: maskHeaders(rule.headers) } : rule))
    : rules;

/**
 * Masks sensitive authentication fields (tokens and request rule headers) from Redux state
 * before exposing state snapshots to host application listeners.
 */
export const maskSecurityState = (state) => {
    if (!state || typeof state !== 'object') {
        return state;
    }
    let next = state;
    if (state.security) {
        const sec = state.security;
        next = {
            ...next,
            security: {
                ...sec,
                ...(sec.token ? { token: MASK } : {}),
                ...(sec.refresh_token ? { refresh_token: MASK } : {}),
                ...(sec.authHeader ? { authHeader: MASK } : {}),
                ...(sec.rules ? { rules: maskRules(sec.rules) } : {}),
                ...(sec.previousRules ? { previousRules: maskRules(sec.previousRules) } : {})
            }
        };
    }
    if (state.localConfig?.requestsConfigurationRules) {
        next = {
            ...next,
            localConfig: {
                ...state.localConfig,
                requestsConfigurationRules: maskRules(state.localConfig.requestsConfigurationRules)
            }
        };
    }
    return next;
};

/**
 * Masks sensitive authentication fields from Redux actions before forwarding to `onAction` listeners.
 */
export const maskSecurityAction = (action) => {
    if (!action || typeof action !== 'object') {
        return action;
    }
    switch (action.type) {
    case LOGIN_SUCCESS:
    case REFRESH_SUCCESS:
    case SESSION_VALID: {
        const userDetails = action.userDetails ? {
            ...action.userDetails,
            ...(action.userDetails.access_token ? { access_token: MASK } : {}),
            ...(action.userDetails.refresh_token ? { refresh_token: MASK } : {})
        } : action.userDetails;
        return {
            ...action,
            ...(action.password ? { password: MASK } : {}),
            userDetails
        };
    }
    case LOCAL_CONFIG_LOADED:
        return action.config?.requestsConfigurationRules ? {
            ...action,
            config: {
                ...action.config,
                requestsConfigurationRules: maskRules(action.config.requestsConfigurationRules)
            }
        } : action;
    case LOAD_REQUESTS_RULES:
    case UPDATE_REQUESTS_RULES:
        return action.rules ? { ...action, rules: maskRules(action.rules) } : action;
    default:
        return action;
    }
};

const safeCall = (fn) => {
    try {
        fn();
    } catch (e) {
        console.error('MapStore2 JS API listener error:', e); // eslint-disable-line no-console
    }
};

/**
 * Creates a headless JS API bridge that owns instance listeners, the pre-ready action buffer,
 * and the `ready` Promise. Connects to a MapStore Redux store via `attach(store)`.
 *
 * @param {object} [options]
 * @param {string} [options.readyAction] Redux action type that resolves `ready` and flushes buffered actions
 * @returns {object} bridge API handle
 */
export const createApiBridge = ({ readyAction } = {}) => {
    const actionTrigger = generateActionTrigger(readyAction);
    let actionListeners = {};
    let stateListeners = [];
    let store = null;
    let unsubscribe = null;
    let destroyed = false;
    let isReady = false;
    let resolveReady;
    const ready = new Promise((resolve) => {
        resolveReady = resolve;
    });

    const dispatchImmediateOrBuffer = (action) => {
        if (destroyed) {
            return;
        }
        // Dispatch directly once ready so security updates apply immediately without waiting on the epic buffer
        if (store && isReady) {
            store.dispatch(action);
        } else {
            actionTrigger.trigger(action);
        }
    };

    const attach = (s) => {
        if (destroyed || !s) {
            return;
        }
        store = s;
        if (store.storeManager) {
            store.storeManager.addEpics('jsapi', { jsAPIEpic: actionTrigger.epic });
            store.storeManager.unmuteEpics('jsapi');
        }
        if (store.subscribe) {
            unsubscribe = store.subscribe(() => {
                if (destroyed || !stateListeners.length) {
                    return;
                }
                const masked = maskSecurityState(store.getState());
                // Snapshot listeners so offStateChange() inside a callback does not skip remaining listeners
                [...stateListeners].forEach(({ listener, selector }) => {
                    safeCall(() => listener.call(null, selector(masked)));
                });
            });
        }
        if (!isReady && !readyAction) {
            isReady = true;
            resolveReady();
        }
        if (store.addActionListener) {
            store.addActionListener((action) => {
                if (destroyed) {
                    return;
                }
                // Unwrap Redux DevTools PERFORM_ACTION wrapper so listeners see the real action
                const act = action.type === 'PERFORM_ACTION' && action.action || action;
                if (!isReady && act.type === readyAction) {
                    isReady = true;
                    resolveReady();
                }
                const typeListeners = actionListeners[act.type] || [];
                const wildListeners = actionListeners['*'] || [];
                if (!typeListeners.length && !wildListeners.length) {
                    return;
                }
                const maskedAction = maskSecurityAction(act);
                typeListeners
                    .concat(wildListeners)
                    .forEach((listener) => safeCall(() => listener.call(null, maskedAction)));
            });
        }
    };

    return {
        attach,
        ready,
        getState: () => (store ? maskSecurityState(store.getState()) : undefined),
        triggerAction: (action) => {
            if (!destroyed) {
                actionTrigger.trigger(action);
            }
        },
        onAction: (type, listener) => {
            if (destroyed || typeof listener !== 'function') {
                return;
            }
            actionListeners[type] = [...(actionListeners[type] || []), listener];
        },
        offAction: (type, listener) => {
            actionListeners[type] = (actionListeners[type] || []).filter((l) => l !== listener);
        },
        onStateChange: (listener, selector = (state) => state) => {
            if (destroyed || typeof listener !== 'function') {
                return;
            }
            stateListeners.push({ listener, selector });
        },
        offStateChange: (listener) => {
            stateListeners = stateListeners.filter((l) => l.listener !== listener);
        },
        setSecurityToken: (token) => {
            dispatchImmediateOrBuffer(refreshSuccess({ access_token: token ?? null }));
        },
        setRequestsConfigurationRules: (rules) => {
            dispatchImmediateOrBuffer(updateRequestsRules(rules));
        },
        destroy: () => {
            if (destroyed) {
                return;
            }
            destroyed = true;
            actionTrigger.stop();
            unsubscribe?.();
            unsubscribe = null;
            store?.storeManager?.muteEpics?.('jsapi');
            actionListeners = {};
            stateListeners = [];
            store = null;
        }
    };
};

export default createApiBridge;
