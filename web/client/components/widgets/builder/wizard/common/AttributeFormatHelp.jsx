import React, { useEffect, useRef, useState } from 'react';
import { Glyphicon, Overlay, Popover } from 'react-bootstrap';

export default function AttributeFormatHelp({ id, title, text }) {
    const [show, setShow] = useState(false);
    const target = useRef(null);
    const closeTimer = useRef(null);
    const open = () => {
        clearTimeout(closeTimer.current);
        setShow(true);
    };
    const close = () => {
        clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(() => setShow(false), 300);
    };
    useEffect(() => () => clearTimeout(closeTimer.current), []);
    return (
        <>
            <span ref={target} tabIndex={0} role="button" aria-describedby={show ? id : undefined}
                onMouseEnter={open} onMouseLeave={close} onFocus={open} onBlur={close}>
                <Glyphicon className="text-info" glyph="question-sign" />
            </span>
            <Overlay show={show} target={target.current} placement="top" container={document.body}>
                <Popover id={id} title={title} style={{ zIndex: 10000 }}
                    onMouseEnter={open} onMouseLeave={close} onFocus={open} onBlur={close}>
                    {text}
                </Popover>
            </Overlay>
        </>
    );
}
