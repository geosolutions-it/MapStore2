/*
 * Copyright 2024, GeoSolutions Sas.
 * All rights reserved.
 *
 * This source code is licensed under the BSD-style license found in the
 * LICENSE file in the root directory of this source tree.
 */

import React, { useEffect, useRef, useState } from 'react';
import { Alert, Glyphicon } from 'react-bootstrap';

import Thumbnail from '../../../components/misc/Thumbnail';
import Button from '../../../components/layout/Button';
import tooltip from '../../../components/misc/enhancers/tooltip';
import FlexBox from '../../../components/layout/FlexBox';
import Text from '../../../components/layout/Text';
import Message from '../../../components/I18N/Message';
import { THUMBNAIL_DATA_KEY } from '../../../utils/GeostoreUtils';

const ButtonWithToolTip = tooltip(Button);

function DetailsThumbnail({
    icon,
    editing,
    thumbnail: thumbnailProp,
    width = 300,
    height = 180,
    onChange,
    resource
}) {

    const thumbnail = resource?.attributes?.[THUMBNAIL_DATA_KEY] ?? thumbnailProp;
    const [errors, setErrors] = useState([]);

    useEffect(() => {
        if (!editing) {
            setErrors([]);
        }
    }, [editing]);

    const thumbnailRef = useRef(null);
    const handleUpload = () => {
        const input = thumbnailRef?.current?.querySelector('input');
        if (input) {
            input.click();
        }
    };

    return (
        <FlexBox
            ref={thumbnailRef}
            classNames={[
                'ms-details-thumbnail',
                'ms-resource-card-img',
                'ms-image-colors',
                '_relative'
            ]}
            centerChildren
        >
            {icon && !thumbnail ? <Text fontSize="xxl"><Glyphicon {...icon} /></Text> : null}
            {editing
                ? <>
                    <Thumbnail
                        style={{ position: 'absolute', width: '100%', height: '100%' }}
                        thumbnail={thumbnail}
                        onUpdate={(data) => {
                            setErrors([]);
                            onChange(data);
                        }}
                        onError={(error) => setErrors(Array.isArray(error) ? error : [error])}
                        thumbnailOptions={{
                            preserveAspectRatio: true,
                            width,
                            height
                        }}
                    />
                    <FlexBox className="_absolute _margin-sm _corner-tl btn-group">
                        <ButtonWithToolTip
                            variant="primary"
                            square
                            onClick={() => handleUpload()}
                            tooltipId="resourcesCatalog.uploadImage"
                            tooltipPosition={"top"}
                        >
                            <Glyphicon glyph="upload" />
                        </ButtonWithToolTip>
                        <ButtonWithToolTip
                            variant="primary"
                            size="xs"
                            square
                            onClick={() => {
                                setErrors([]);
                                onChange('');
                            }}
                            tooltipId="resourcesCatalog.removeThumbnail"
                            tooltipPosition={"top"}
                        >
                            <Glyphicon glyph="trash" />
                        </ButtonWithToolTip>
                    </FlexBox>
                    {errors.length > 0 ? <Alert bsStyle="danger" className="_absolute _corner-bl _margin-sm">
                        <Message msgId="map.error" />
                        {errors.includes('FORMAT') ? <div><Message msgId="map.errorFormat" /></div> : null}
                        {errors.includes('SIZE') ? <div><Message msgId="map.errorSize" /></div> : null}
                    </Alert> : null}
                </>
                : <>
                    {thumbnail ? <img src={thumbnail}/> : null}
                </>}
        </FlexBox>
    );
}

export default DetailsThumbnail;
