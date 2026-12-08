FROM alpine:3.19

RUN apk add --no-cache curl bash

COPY run-scheduler.sh /run-scheduler.sh
RUN chmod +x /run-scheduler.sh

CMD ["/run-scheduler.sh"]
