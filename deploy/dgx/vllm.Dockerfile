FROM vllm/vllm-openai@sha256:871fc9b75a97dc6f58449bfb2aa30cab685c87a8bf6b4519a75c4760c1f8bcd8

USER root
RUN groupadd --gid 10001 vllm \
    && useradd --uid 10001 --gid 10001 --no-create-home --home-dir /tmp --shell /usr/sbin/nologin vllm \
    && python3 -m pip install --no-cache-dir --no-deps \
    av==18.0.0 \
    scipy==1.18.0 \
    soundfile==0.14.0 \
    soxr==1.1.0

USER 10001:10001
