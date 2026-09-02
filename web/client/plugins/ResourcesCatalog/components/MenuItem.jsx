/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React from 'react';
import { createPortal } from 'react-dom';
import PropTypes from 'prop-types';
import { Dropdown, Glyphicon, MenuItem as RBMenuItem } from 'react-bootstrap';

import Message from '../../../components/I18N/Message';
import HTML from '../../../components/I18N/HTML';
import MenuNavLink from './MenuNavLink';
import Button from '../../../components/layout/Button';
import { getSafeHref } from '../../../utils/URLUtils';

/**
 * List of menu items for the `dropdown` type
 * @name DropdownMenuItems
 * @prop {object[]} items list of items
 * @prop {string} target default link target to be used. `item.target` takes precedence
 */
const DropdownMenuItems = ({
    items,
    target
}) => {
    return <>
        {items
            .map((itm, idx) => {
                if (itm.Component) {
                    return (
                        <itm.Component
                            key={idx}
                            variant="default"
                            className={itm.className}
                            showMessage
                            dataMsId={itm.dataMsId}
                            {...(itm.dataMsId ? { 'data-ms-id': itm.dataMsId } : {})}
                        />
                    );
                }
                if (itm.type === 'divider') {
                    return <RBMenuItem key={idx} divider />;
                }
                const menuItemAttributes = itm.menuItemAttributes || {};
                const labelNode = itm.labelId ? <Message msgId={itm.labelId} /> : itm.label;
                return (
                    <React.Fragment key={idx}>
                        <RBMenuItem
                            href={getSafeHref(itm.href) || undefined}
                            style={itm.style}
                            as={itm?.items ? 'span' : 'a' }
                            target={itm.target ?? target}
                            className={itm.className}
                            {...menuItemAttributes}
                        >
                            {itm.glyph ? <Glyphicon glyph={itm.glyph} /> : null}
                            {itm.glyph && labelNode ? ' ' : null}
                            {labelNode}
                        </RBMenuItem>

                        {itm?.items && <div className="ms-nested-menu-items">
                            <DropdownMenuItems items={itm?.items} target={target}/>
                        </div>}
                    </React.Fragment>
                );
            })}
    </>;
};

/**
 * Menu item component
 * @name MenuItem
 * @prop {object} item the item menu
 * @prop {string} item.type menu type, one of `dropdown`, `link`, `logo`, `button`, `divider`, `placeholder` and `message`
 * @prop {string} item.Component custom component for the menu item, it has priority over the `type`
 * @prop {object[]} item.items list of items (`dropdown` type)
 * @prop {string} item.id menu item identifier (`dropdown` type)
 * @prop {string} item.noCaret hide the caret (`dropdown` type)
 * @prop {string} item.label label rendered as menu item content
 * @prop {string} item.labelId a message id rendered as menu item content, it has priority over label
 * @prop {string} item.href a url link for the menu item
 * @prop {string} item.target link html target attribute
 * @prop {string} item.style custom inline style
 * @prop {string} item.className custom class name
 * @prop {string} item.glyph glyph name
 * @prop {string} item.iconType glyph types (see `Icon` component)
 * @prop {string} item.square square style for button
 * @prop {string} item.tooltipId tooltip message id
 * @prop {string} item.src image source
 * @prop {node} containerNode the node to append the child element into a DOM
 * @prop {number} tabIndex define navigation order
 * @prop {string} size button size, one of `xs`, `sm`, `md` or `xl`
 * @prop {bool} alignRight align the dropdown menu to the right
 * @prop {string} variant style for the button, one of `undefined`, `default` or `primary`
 * @prop {string} target default link target to be used. `item.target` takes precedence
 * @prop {any} menuItemComponent a default component to be passed as a prop to a custom `item.Component`
 */
const MenuItem = ({
    item,
    containerNode,
    tabIndex,
    size,
    alignRight,
    variant,
    menuItemComponent,
    onClick,
    target: defaultTarget
}) => {

    const {
        id,
        type,
        label,
        labelId = '',
        items = [],
        href,
        style,
        Component,
        target: itemTarget,
        className,
        noCaret,
        glyph,
        iconType,
        square,
        tooltipId,
        src,
        toggleAttributes,
        menuItemAttributes,
        dataMsId
    } = item || {};

    const target = itemTarget ?? defaultTarget;

    if (Component) {
        return <Component
            variant={variant}
            size={size}
            className={className}
            component={menuItemComponent}
            dataMsId={dataMsId}
        />;
    }

    const labelNode = labelId ? <Message msgId={labelId} /> : label;

    if (type === 'dropdown') {
        return (<li>
            <Dropdown
                id={`ms-dropdown-${id}`}
                className={`${className ? ` ${className}` : ''}`}
                pullRight={alignRight}
            >
                <Dropdown.Toggle
                    id={ `ms-toggle-dropdown-${id}`}
                    bsStyle={variant}
                    tabIndex={tabIndex}
                    style={style}
                    bsSize={size}
                    noCaret={noCaret}
                    {...toggleAttributes}
                >
                    {src
                        ? <img src={src} />
                        : (
                            <>
                                {glyph ? <Glyphicon glyph={glyph} /> : null}
                                {glyph && labelNode ? ' ' : null}
                                {labelNode}
                            </>
                        )}
                </Dropdown.Toggle>
                {containerNode
                    ? createPortal(<Dropdown.Menu>
                        <DropdownMenuItems items={items} target={defaultTarget} />
                    </Dropdown.Menu>, containerNode.parentNode)
                    : <Dropdown.Menu>
                        <DropdownMenuItems items={items} target={defaultTarget} />
                    </Dropdown.Menu>}
            </Dropdown>
        </li>);
    }

    if (type === 'link') {
        return (<li>
            <MenuNavLink href={href} target={target} {...(menuItemAttributes || {})}>
                {glyph ? <Glyphicon glyph={glyph} type={iconType}/> : null}
                {glyph && labelNode ? ' ' : null}
                {labelNode}
            </MenuNavLink>
        </li>);

    }

    if (type === 'logo') {
        const imageNode = <img src={src} style={{ width: 'auto', height: '2rem', objectFit: 'contain', ...style }} />;
        return (<li>{href ? (
            <MenuNavLink href={href} target={target}>
                {imageNode}
            </MenuNavLink>
        ) : imageNode}</li>);

    }

    if (type === 'button') {
        return (<li>
            <Button
                onClick={onClick}
                square={square}
                tooltipId={tooltipId}
                variant={variant}
                size={size}
                href={getSafeHref(href) || undefined}
                target={target}
                borderTransparent
                dataMsId={dataMsId}
                {...(menuItemAttributes || {})}
            >
                {glyph ? <Glyphicon glyph={glyph} /> : null}
                {glyph && labelNode ? ' ' : null}
                {labelNode}
            </Button>
        </li>);
    }

    if (type === 'divider') {
        return <li><div className="ms-menu-divider" style={style}></div></li>;
    }

    if (type === 'placeholder') {
        return <li><span /></li>;
    }

    if (type === 'message' && labelId) {
        return <li><HTML msgId={labelId} /></li>;
    }

    return null;
};

MenuItem.propTypes = {
    item: PropTypes.object,
    containerNode: PropTypes.element,
    tabIndex: PropTypes.number,
    draggable: PropTypes.bool,
    size: PropTypes.string,
    alignRight: PropTypes.bool,
    variant: PropTypes.string,
    target: PropTypes.string,
    menuItemComponent: PropTypes.any
};

export default MenuItem;
