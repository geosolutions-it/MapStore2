import Rx from 'rxjs';

export const generateActionTrigger = (startAction) => {
    var eventStream = new Rx.Subject();
    let init = false;
    const buffer = [];
    eventStream.publish();
    return {
        trigger: (action) => init ? eventStream.next(action) : buffer.push(action),
        stop: () => eventStream.complete(),
        epic: (action$) =>
            (startAction ? action$.ofType(startAction).take(1) : Rx.Observable.of(true)).switchMap(() => {
                init = true;
                return Rx.Observable.from(buffer).concat(eventStream);
            })
    };
};


export default {
    generateActionTrigger
};
