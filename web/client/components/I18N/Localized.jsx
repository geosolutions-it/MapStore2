import PropTypes from 'prop-types';

/**
 * Copyright 2015, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */
import React from 'react';

import { IntlProvider } from 'react-intl';

const collectMessages = (messages, prefix, result) => {
    Object.keys(messages).forEach((key) => {
        const value = messages[key];
        const path = prefix + key;
        if (typeof value !== 'string') {
            collectMessages(value, path + '.', result);
        } else if (!Object.prototype.hasOwnProperty.call(result, path)) {
            result[path] = value;
        }
    });
    return result;
};

/**
 * Flattens a nested messages object into a single level object, using
 * the dot separated path of each string as key
 * (e.g. `{a: {b: "text"}}` becomes `{"a.b": "text"}`).
 * When two entries produce the same path, the first one found wins.
 * @param {object} messages the nested messages
 * @param {string} [prefix=''] path prepended to every key
 * @returns {object} the flat messages
 */
export const flattenMessages = (messages, prefix = '') => collectMessages(messages, prefix, {});

class Localized extends React.Component {
    static propTypes = {
        locale: PropTypes.string,
        messages: PropTypes.object,
        loadingError: PropTypes.string,
        localeKey: PropTypes.bool
    };

    static childContextTypes = {
        locale: PropTypes.string,
        messages: PropTypes.object,
        localeKey: PropTypes.bool
    };
    static defaultProps = {
        localeKey: true
    };
    getChildContext() {
        return {
            locale: this.props.locale,
            messages: this.props.messages
        };
    }

    componentDidMount() {
        this.updateDocumentLangAttribute();
    }

    componentDidUpdate(prevProps) {
        if (this.props.locale !== prevProps.locale) {
            this.updateDocumentLangAttribute();
        }
    }

    render() {
        let { children } = this.props;

        if (this.props.messages && this.props.locale) {
            if (typeof children === 'function') {
                children = children();
            }

            return (<IntlProvider {...this.props.localeKey && { key: this.props.locale }} locale={this.props.locale}
                messages={this.getFlatMessages()}
            >
                {children}
            </IntlProvider>);
            // return React.Children.only(children);
        } else if (this.props.loadingError) {
            return <div className="loading-locale-error">{this.props.loadingError}</div>;
        }
        return null;
    }

    /**
     * Returns the flat version of `props.messages`, computed only
     * when the messages object changes.
     */
    getFlatMessages = () => {
        if (this.flatMessagesSource !== this.props.messages) {
            this.flatMessagesSource = this.props.messages;
            this.flatMessages = flattenMessages(this.props.messages);
        }
        return this.flatMessages;
    };

    updateDocumentLangAttribute() {
        if (document?.documentElement) {
            document.documentElement.setAttribute("lang", this.props.locale);
        }
    }
}

export default Localized;
