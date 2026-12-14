var __defProp = Object.defineProperty;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
var __export = (target, all) => {
  for (var name2 in all)
    __defProp(target, name2, { get: all[name2], enumerable: true });
};

// node_modules/hono/dist/http-exception.js
var HTTPException;
var init_http_exception = __esm({
  "node_modules/hono/dist/http-exception.js"() {
    HTTPException = class extends Error {
      res;
      status;
      /**
      * Creates an instance of `HTTPException`.
      * @param status - HTTP status code for the exception. Defaults to 500.
      * @param options - Additional options for the exception.
      */
      constructor(status = 500, options) {
        super(options?.message, { cause: options?.cause });
        this.res = options?.res;
        this.status = status;
      }
      /**
      * Returns the response object associated with the exception.
      * If a response object is not provided, a new response is created with the error message and status code.
      * @returns The response object.
      */
      getResponse() {
        if (this.res) return new Response(this.res.body, {
          status: this.status,
          headers: this.res.headers
        });
        return new Response(this.message, { status: this.status });
      }
    };
  }
});

// node_modules/hono/dist/request/constants.js
var GET_MATCH_RESULT;
var init_constants = __esm({
  "node_modules/hono/dist/request/constants.js"() {
    GET_MATCH_RESULT = Symbol();
  }
});

// node_modules/hono/dist/utils/crypto.js
var init_crypto = __esm({
  "node_modules/hono/dist/utils/crypto.js"() {
  }
});

// node_modules/hono/dist/utils/buffer.js
var bufferToFormData;
var init_buffer = __esm({
  "node_modules/hono/dist/utils/buffer.js"() {
    init_crypto();
    bufferToFormData = (arrayBuffer, contentType) => {
      return new Response(arrayBuffer, { headers: { "Content-Type": contentType.replace(/^[^;]+/, (mediaType) => mediaType.toLowerCase()) } }).formData();
    };
  }
});

// node_modules/hono/dist/utils/body.js
async function parseFormData(request, options) {
  if (!isRawRequest(request) && request.bodyCache.formData) return convertFormDataToBodyData(await request.bodyCache.formData, options);
  const headers = isRawRequest(request) ? request.headers : request.raw.headers;
  const arrayBuffer = await request.arrayBuffer();
  const formDataPromise = bufferToFormData(arrayBuffer, headers.get("Content-Type") || "");
  if (!isRawRequest(request)) request.bodyCache.formData = formDataPromise;
  const formData = await formDataPromise;
  if (formData) return convertFormDataToBodyData(formData, options);
  return {};
}
function convertFormDataToBodyData(formData, options) {
  const form = /* @__PURE__ */ Object.create(null);
  const nestingState = { count: 0 };
  formData.forEach((value, key) => {
    if (!(options.all || key.endsWith("[]"))) form[key] = value;
    else handleParsingAllValues(form, key, value);
  });
  if (options.dot) Object.entries(form).forEach(([key, value]) => {
    if (key.includes(".")) {
      handleParsingNestedValues(form, key, value, nestingState);
      delete form[key];
    }
  });
  return form;
}
var MAX_NESTED_OBJECTS, isRawRequest, parseBody, handleParsingAllValues, handleParsingNestedValues, throwNestingLimitExceeded;
var init_body = __esm({
  "node_modules/hono/dist/utils/body.js"() {
    init_buffer();
    MAX_NESTED_OBJECTS = 1e4;
    isRawRequest = (request) => "headers" in request;
    parseBody = async (request, options = /* @__PURE__ */ Object.create(null)) => {
      const { all = false, dot = false } = options;
      const mediaType = (isRawRequest(request) ? request.headers : request.raw.headers).get("Content-Type")?.split(";")[0].trim().toLowerCase();
      if (mediaType === "multipart/form-data" || mediaType === "application/x-www-form-urlencoded") return parseFormData(request, {
        all,
        dot
      });
      return {};
    };
    handleParsingAllValues = (form, key, value) => {
      if (form[key] !== void 0) {
        if (Array.isArray(form[key])) form[key].push(value);
        else form[key] = [form[key], value];
      } else if (!key.endsWith("[]")) form[key] = value;
      else form[key] = [value];
    };
    handleParsingNestedValues = (form, key, value, state) => {
      if (/(?:^|\.)(?:__proto__|constructor\.prototype)\./.test(key)) return;
      let nestedForm = form;
      const keys = key.split(".", 34);
      if (keys.length > 33) throwNestingLimitExceeded();
      keys.forEach((key2, index) => {
        if (index === keys.length - 1) nestedForm[key2] = value;
        else {
          if (!nestedForm[key2] || typeof nestedForm[key2] !== "object" || Array.isArray(nestedForm[key2]) || nestedForm[key2] instanceof File) {
            if (state.count++ >= MAX_NESTED_OBJECTS) throwNestingLimitExceeded();
            nestedForm[key2] = /* @__PURE__ */ Object.create(null);
          }
          nestedForm = nestedForm[key2];
        }
      });
    };
    throwNestingLimitExceeded = () => {
      throw new Error("Nesting limit exceeded");
    };
  }
});

// node_modules/hono/dist/utils/url.js
var splitPath, splitRoutingPath, extractGroupsFromPath, replaceGroupMarks, patternCache, getPattern, tryDecode, decodeURIWithPreservedPercent, getPath, getPathNoStrict, mergePath, checkOptionalParameter, tryDecodeURIComponent, _decodeURI, _getQueryParam, getQueryParam, getQueryParams, decodeURIComponent_;
var init_url = __esm({
  "node_modules/hono/dist/utils/url.js"() {
    splitPath = (path) => {
      const paths = path.split("/");
      if (paths[0] === "") paths.shift();
      return paths;
    };
    splitRoutingPath = (routePath2) => {
      const { groups, path } = extractGroupsFromPath(routePath2);
      const paths = splitPath(path);
      return replaceGroupMarks(paths, groups);
    };
    extractGroupsFromPath = (path) => {
      const groups = [];
      path = path.replace(/\{[^}]+\}/g, (match2, index) => {
        const mark = `@${index}`;
        groups.push([mark, match2]);
        return mark;
      });
      return {
        groups,
        path
      };
    };
    replaceGroupMarks = (paths, groups) => {
      for (let i = groups.length - 1; i >= 0; i--) {
        const [mark] = groups[i];
        for (let j = paths.length - 1; j >= 0; j--) if (paths[j].includes(mark)) {
          paths[j] = paths[j].replace(mark, groups[i][1]);
          break;
        }
      }
      return paths;
    };
    patternCache = {};
    getPattern = (label, next) => {
      if (label === "*") return "*";
      const match2 = label.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
      if (match2) {
        const cacheKey = `${label}#${next}`;
        if (!patternCache[cacheKey]) {
          if (match2[2]) patternCache[cacheKey] = next && next[0] !== ":" && next[0] !== "*" ? [
            cacheKey,
            match2[1],
            new RegExp(`^(?:${match2[2]})(?=/${next})`)
          ] : [
            label,
            match2[1],
            new RegExp(`^(?:${match2[2]})$`)
          ];
          else patternCache[cacheKey] = [
            label,
            match2[1],
            true
          ];
        }
        return patternCache[cacheKey];
      }
      return null;
    };
    tryDecode = (str, decoder) => {
      try {
        return decoder(str);
      } catch {
        return str.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match2) => {
          try {
            return decoder(match2);
          } catch {
            return match2;
          }
        });
      }
    };
    decodeURIWithPreservedPercent = (value) => decodeURI(value.includes("%25") ? value.replace(/%25/g, "%2525") : value);
    getPath = (request) => {
      const url = request.url;
      const start = url.charCodeAt(0) === 47 ? 0 : url.indexOf("/", url.indexOf(":") + 4);
      let i = start;
      for (; i < url.length; i++) {
        const charCode = url.charCodeAt(i);
        if (charCode === 37) {
          const queryIndex = url.indexOf("?", i);
          const hashIndex = url.indexOf("#", i);
          const end = queryIndex === -1 ? hashIndex === -1 ? void 0 : hashIndex : hashIndex === -1 ? queryIndex : Math.min(queryIndex, hashIndex);
          const path = url.slice(start, end);
          const decoded = tryDecode(path, decodeURIWithPreservedPercent);
          if (/%(?![0-9A-Fa-f]{2})/.test(path)) {
            const rewritten = new URL("http://localhost");
            rewritten.pathname = decoded.replace(/[\\\t\n\r]/g, encodeURIComponent);
            if (tryDecode(rewritten.pathname, decodeURIWithPreservedPercent) !== decoded) return tryDecode(path.replace(/%(?![0-9A-Fa-f]{2})/g, "%25"), decodeURIWithPreservedPercent);
          }
          return decoded;
        } else if (charCode === 63 || charCode === 35) break;
      }
      return url.slice(start, i);
    };
    getPathNoStrict = (request) => {
      const result = getPath(request);
      return result.length > 1 && result.at(-1) === "/" ? result.slice(0, -1) : result;
    };
    mergePath = (base, sub, ...rest) => {
      if (rest.length) sub = mergePath(sub, ...rest);
      return `${base?.[0] === "/" ? "" : "/"}${base}${sub === "/" ? "" : `${base?.at(-1) === "/" ? "" : "/"}${sub?.[0] === "/" ? sub.slice(1) : sub}`}`;
    };
    checkOptionalParameter = (path) => {
      if (path.charCodeAt(path.length - 1) !== 63 || !path.includes(":")) return null;
      const segments = path.split("/");
      const results = [];
      let basePath = "";
      segments.forEach((segment) => {
        if (segment !== "" && !/\:/.test(segment)) basePath += "/" + segment;
        else if (/\:/.test(segment)) {
          if (segment.charCodeAt(segment.length - 1) === 63) {
            if (results.length === 0 && basePath === "") results.push("/");
            else results.push(basePath);
            const optionalSegment = segment.slice(0, -1);
            basePath += "/" + optionalSegment;
            results.push(basePath);
          } else basePath += "/" + segment;
        }
      });
      return results.filter((v, i, a) => a.indexOf(v) === i);
    };
    tryDecodeURIComponent = (str) => str.indexOf("%") !== -1 ? tryDecode(str, decodeURIComponent_) : str;
    _decodeURI = (value) => {
      if (value.indexOf("+") !== -1) value = value.replace(/\+/g, " ");
      return tryDecodeURIComponent(value);
    };
    _getQueryParam = (url, key, multiple) => {
      const hashIndex = url.indexOf("#", 8);
      if (hashIndex !== -1) url = url.slice(0, hashIndex);
      let encoded;
      if (!multiple && key && !/[%+&=]/.test(key)) {
        const queryIndex = url.indexOf("?", 8);
        let keyIndex2 = queryIndex;
        if (keyIndex2 === -1) return;
        if (!url.startsWith(key, keyIndex2 + 1)) keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
        while (keyIndex2 !== -1) {
          const trailingKeyCode = url.charCodeAt(keyIndex2 + key.length + 1);
          if (trailingKeyCode === 61 || trailingKeyCode === 38 || isNaN(trailingKeyCode)) {
            if (keyIndex2 > queryIndex && /(?:^|&)[^=&]*[%+]/.test(url.slice(queryIndex + 1, keyIndex2))) break;
            if (trailingKeyCode === 61) {
              const valueIndex = keyIndex2 + key.length + 2;
              const endIndex = url.indexOf("&", valueIndex);
              return _decodeURI(url.slice(valueIndex, endIndex === -1 ? void 0 : endIndex));
            }
            return "";
          }
          keyIndex2 = url.indexOf(`&${key}`, keyIndex2 + 1);
        }
        encoded = /[%+]/.test(url);
        if (!encoded) return;
      }
      const results = /* @__PURE__ */ Object.create(null);
      encoded ??= /[%+]/.test(url);
      let keyIndex = url.indexOf("?", 8);
      while (keyIndex !== -1) {
        const nextKeyIndex = url.indexOf("&", keyIndex + 1);
        let valueIndex = url.indexOf("=", keyIndex);
        if (valueIndex > nextKeyIndex && nextKeyIndex !== -1) valueIndex = -1;
        let name2 = url.slice(keyIndex + 1, valueIndex === -1 ? nextKeyIndex === -1 ? void 0 : nextKeyIndex : valueIndex);
        if (encoded) name2 = _decodeURI(name2);
        keyIndex = nextKeyIndex;
        if (name2 === "") continue;
        let value;
        if (valueIndex === -1) value = "";
        else {
          value = url.slice(valueIndex + 1, nextKeyIndex === -1 ? void 0 : nextKeyIndex);
          if (encoded) value = _decodeURI(value);
        }
        if (multiple) {
          if (!(results[name2] && Array.isArray(results[name2]))) results[name2] = [];
          results[name2].push(value);
        } else results[name2] ??= value;
      }
      return key ? results[key] : results;
    };
    getQueryParam = _getQueryParam;
    getQueryParams = (url, key) => {
      return _getQueryParam(url, key, true);
    };
    decodeURIComponent_ = decodeURIComponent;
  }
});

// node_modules/hono/dist/request.js
var HonoRequest;
var init_request = __esm({
  "node_modules/hono/dist/request.js"() {
    init_http_exception();
    init_constants();
    init_body();
    init_url();
    HonoRequest = class {
      /**
      * `.raw` can get the raw Request object.
      *
      * @see {@link https://hono.dev/docs/api/request#raw}
      *
      * @example
      * ```ts
      * // For Cloudflare Workers
      * app.post('/', async (c) => {
      *   const metadata = c.req.raw.cf?.hostMetadata?
      *   ...
      * })
      * ```
      */
      raw;
      #validatedData;
      #matchResult;
      routeIndex = 0;
      /**
      * `.path` can get the pathname of the request.
      *
      * @see {@link https://hono.dev/docs/api/request#path}
      *
      * @example
      * ```ts
      * app.get('/about/me', (c) => {
      *   const pathname = c.req.path // `/about/me`
      * })
      * ```
      */
      path;
      bodyCache = {};
      constructor(request, path = "/", matchResult = [[]]) {
        this.raw = request;
        this.path = path;
        this.#matchResult = matchResult;
      }
      param(key) {
        return key ? this.#getDecodedParam(key) : this.#getAllDecodedParams();
      }
      #getDecodedParam(key) {
        const paramKey = this.#matchResult[0][this.routeIndex]?.[1][key];
        const param = this.#getParamValue(paramKey);
        return param && tryDecodeURIComponent(param);
      }
      #getAllDecodedParams() {
        const decoded = {};
        const keys = Object.keys(this.#matchResult[0][this.routeIndex]?.[1] ?? {});
        for (const key of keys) {
          const value = this.#getParamValue(this.#matchResult[0][this.routeIndex][1][key]);
          if (value !== void 0) decoded[key] = tryDecodeURIComponent(value);
        }
        return decoded;
      }
      #getParamValue(paramKey) {
        return this.#matchResult[1] ? this.#matchResult[1][paramKey] : paramKey;
      }
      query(key) {
        return getQueryParam(this.url, key);
      }
      queries(key) {
        return getQueryParams(this.url, key);
      }
      header(name2) {
        if (name2) return this.raw.headers.get(name2) ?? void 0;
        const headerData = /* @__PURE__ */ Object.create(null);
        this.raw.headers.forEach((value, key) => {
          headerData[key] = value;
        });
        return headerData;
      }
      async parseBody(options) {
        return parseBody(this, options);
      }
      #cachedBody = (key) => {
        const { bodyCache, raw: raw2 } = this;
        const cachedBody = bodyCache[key];
        if (cachedBody) return cachedBody;
        for (const anyCachedKey in bodyCache) return bodyCache[anyCachedKey].then((body) => {
          if (anyCachedKey === "json") body = JSON.stringify(body);
          const contentType = anyCachedKey === "formData" ? void 0 : raw2.headers.get("content-type");
          return new Response(body, { headers: contentType ? { "Content-Type": contentType } : void 0 })[key]();
        });
        return bodyCache[key] = raw2[key]();
      };
      /**
      * `.json()` can parse Request body of type `application/json`
      *
      * @see {@link https://hono.dev/docs/api/request#json}
      *
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.json()
      * })
      * ```
      */
      json() {
        return this.#cachedBody("text").then((text) => JSON.parse(text));
      }
      /**
      * `.text()` can parse Request body of type `text/plain`
      *
      * @see {@link https://hono.dev/docs/api/request#text}
      *
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.text()
      * })
      * ```
      */
      text() {
        return this.#cachedBody("text");
      }
      /**
      * `.arrayBuffer()` parse Request body as an `ArrayBuffer`
      *
      * @see {@link https://hono.dev/docs/api/request#arraybuffer}
      *
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.arrayBuffer()
      * })
      * ```
      */
      arrayBuffer() {
        return this.#cachedBody("arrayBuffer");
      }
      /**
      * `.bytes()` parses the request body as a `Uint8Array`.
      *
      * @see {@link https://hono.dev/docs/api/request#bytes}
      *
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.bytes()
      * })
      * ```
      */
      bytes() {
        return this.#cachedBody("arrayBuffer").then((buffer) => new Uint8Array(buffer));
      }
      /**
      * Parses the request body as a `Blob`.
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.blob();
      * });
      * ```
      * @see https://hono.dev/docs/api/request#blob
      */
      blob() {
        return this.#cachedBody("blob");
      }
      /**
      * Parses the request body as `FormData`.
      * @example
      * ```ts
      * app.post('/entry', async (c) => {
      *   const body = await c.req.formData();
      * });
      * ```
      * @see https://hono.dev/docs/api/request#formdata
      */
      formData() {
        return this.#cachedBody("formData");
      }
      /**
      * Adds validated data to the request.
      *
      * @param target - The target of the validation.
      * @param data - The validated data to add.
      */
      addValidatedData(target, data) {
        (this.#validatedData ??= {})[target] = data;
      }
      valid(target) {
        return this.#validatedData?.[target];
      }
      /**
      * `.url` can get the request url strings.
      *
      * @see {@link https://hono.dev/docs/api/request#url}
      *
      * @example
      * ```ts
      * app.get('/about/me', (c) => {
      *   const url = c.req.url // `http://localhost:8787/about/me`
      *   ...
      * })
      * ```
      */
      get url() {
        return this.raw.url;
      }
      /**
      * `.method` can get the method name of the request.
      *
      * @see {@link https://hono.dev/docs/api/request#method}
      *
      * @example
      * ```ts
      * app.get('/about/me', (c) => {
      *   const method = c.req.method // `GET`
      * })
      * ```
      */
      get method() {
        return this.raw.method;
      }
      get [GET_MATCH_RESULT]() {
        return this.#matchResult;
      }
      /**
      * `.matchedRoutes` can return a matched route in the handler
      *
      * @deprecated
      *
      * Use matchedRoutes helper defined in "hono/route" instead.
      *
      * @see {@link https://hono.dev/docs/api/request#matchedroutes}
      *
      * @example
      * ```ts
      * app.use('*', async function logger(c, next) {
      *   await next()
      *   c.req.matchedRoutes.forEach(({ handler, method, path }, i) => {
      *     const name = handler.name || (handler.length < 2 ? '[handler]' : '[middleware]')
      *     console.log(
      *       method,
      *       ' ',
      *       path,
      *       ' '.repeat(Math.max(10 - path.length, 0)),
      *       name,
      *       i === c.req.routeIndex ? '<- respond from here' : ''
      *     )
      *   })
      * })
      * ```
      */
      get matchedRoutes() {
        return this.#matchResult[0].map(([[, route]]) => route);
      }
      /**
      * `.routePath` can retrieve the path registered within the handler
      *
      * @deprecated
      *
      * Use routePath helper defined in "hono/route" instead.
      *
      * @see {@link https://hono.dev/docs/api/request#routepath}
      *
      * @example
      * ```ts
      * app.get('/posts/:id', (c) => {
      *   return c.json({ path: c.req.routePath })
      * })
      * ```
      */
      get routePath() {
        return this.#matchResult[0].map(([[, route]]) => route)[this.routeIndex].path;
      }
    };
  }
});

// node_modules/hono/dist/utils/html.js
var HtmlEscapedCallbackPhase, raw, resolveCallback;
var init_html = __esm({
  "node_modules/hono/dist/utils/html.js"() {
    HtmlEscapedCallbackPhase = {
      Stringify: 1,
      BeforeStream: 2,
      Stream: 3
    };
    raw = (value, callbacks) => {
      const escapedString = new String(value);
      escapedString.isEscaped = true;
      escapedString.callbacks = callbacks;
      return escapedString;
    };
    resolveCallback = async (str, phase, preserveCallbacks, context, buffer) => {
      if (typeof str === "object" && !(str instanceof String)) {
        if (!(str instanceof Promise)) str = str.toString();
        if (str instanceof Promise) str = await str;
      }
      const callbacks = str.callbacks;
      if (!callbacks?.length) return Promise.resolve(str);
      if (buffer) buffer[0] += str;
      else buffer = [str];
      const resStr = Promise.all(callbacks.map((c) => c({
        phase,
        buffer,
        context
      }))).then((res) => Promise.all(res.filter(Boolean).map((str2) => resolveCallback(str2, phase, false, context, buffer))).then(() => buffer[0]));
      if (preserveCallbacks) return raw(await resStr, callbacks);
      else return resStr;
    };
  }
});

// node_modules/hono/dist/context.js
var TEXT_PLAIN, setDefaultContentType, createResponseInstance, Context;
var init_context = __esm({
  "node_modules/hono/dist/context.js"() {
    init_request();
    init_html();
    TEXT_PLAIN = "text/plain; charset=UTF-8";
    setDefaultContentType = (contentType, headers) => {
      return {
        "Content-Type": contentType,
        ...headers
      };
    };
    createResponseInstance = (body, init2) => new Response(body, init2);
    Context = class {
      #rawRequest;
      #req;
      /**
      * `.env` can get bindings (environment variables, secrets, KV namespaces, D1 database, R2 bucket etc.) in Cloudflare Workers.
      *
      * @see {@link https://hono.dev/docs/api/context#env}
      *
      * @example
      * ```ts
      * // Environment object for Cloudflare Workers
      * app.get('*', async c => {
      *   const counter = c.env.COUNTER
      * })
      * ```
      */
      env = {};
      #var;
      finalized = false;
      /**
      * `.error` can get the error object from the middleware if the Handler throws an error.
      *
      * @see {@link https://hono.dev/docs/api/context#error}
      *
      * @example
      * ```ts
      * app.use('*', async (c, next) => {
      *   await next()
      *   if (c.error) {
      *     // do something...
      *   }
      * })
      * ```
      */
      error;
      #status;
      #executionCtx;
      #res;
      #layout;
      #renderer;
      #notFoundHandler;
      #preparedHeaders;
      #matchResult;
      #path;
      /**
      * Creates an instance of the Context class.
      *
      * @param req - The Request object.
      * @param options - Optional configuration options for the context.
      */
      constructor(req, options) {
        this.#rawRequest = req;
        if (options) {
          this.#executionCtx = options.executionCtx;
          this.env = options.env;
          this.#notFoundHandler = options.notFoundHandler;
          this.#path = options.path;
          this.#matchResult = options.matchResult;
        }
      }
      /**
      * `.req` is the instance of {@link HonoRequest}.
      */
      get req() {
        this.#req ??= new HonoRequest(this.#rawRequest, this.#path, this.#matchResult);
        return this.#req;
      }
      /**
      * @see {@link https://hono.dev/docs/api/context#event}
      * The FetchEvent associated with the current request.
      *
      * @throws Will throw an error if the context does not have a FetchEvent.
      */
      get event() {
        if (this.#executionCtx && "respondWith" in this.#executionCtx) return this.#executionCtx;
        else throw Error("This context has no FetchEvent");
      }
      /**
      * @see {@link https://hono.dev/docs/api/context#executionctx}
      * The ExecutionContext associated with the current request.
      *
      * @throws Will throw an error if the context does not have an ExecutionContext.
      */
      get executionCtx() {
        if (this.#executionCtx) return this.#executionCtx;
        else throw Error("This context has no ExecutionContext");
      }
      /**
      * @see {@link https://hono.dev/docs/api/context#res}
      * The Response object for the current request.
      */
      get res() {
        return this.#res ||= createResponseInstance(null, { headers: this.#preparedHeaders ??= new Headers() });
      }
      /**
      * Sets the Response object for the current request.
      *
      * @param _res - The Response object to set.
      */
      set res(_res) {
        if (this.#res && _res) {
          _res = createResponseInstance(_res.body, _res);
          for (const [k, v] of this.#res.headers.entries()) {
            if (k === "content-type") continue;
            if (k === "set-cookie") {
              const cookies = this.#res.headers.getSetCookie();
              _res.headers.delete("set-cookie");
              for (const cookie of cookies) _res.headers.append("set-cookie", cookie);
            } else _res.headers.set(k, v);
          }
        }
        this.#res = _res;
        this.finalized = true;
      }
      /**
      * `.render()` can create a response within a layout.
      *
      * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
      *
      * @example
      * ```ts
      * app.get('/', (c) => {
      *   return c.render('Hello!')
      * })
      * ```
      */
      render = (...args) => {
        this.#renderer ??= (content) => this.html(content);
        return this.#renderer(...args);
      };
      /**
      * Sets the layout for the response.
      *
      * @param layout - The layout to set.
      * @returns The layout function.
      */
      setLayout = (layout) => this.#layout = layout;
      /**
      * Gets the current layout for the response.
      *
      * @returns The current layout function.
      */
      getLayout = () => this.#layout;
      /**
      * `.setRenderer()` can set the layout in the custom middleware.
      *
      * @see {@link https://hono.dev/docs/api/context#render-setrenderer}
      *
      * @example
      * ```tsx
      * app.use('*', async (c, next) => {
      *   c.setRenderer((content) => {
      *     return c.html(
      *       <html>
      *         <body>
      *           <p>{content}</p>
      *         </body>
      *       </html>
      *     )
      *   })
      *   await next()
      * })
      * ```
      */
      setRenderer = (renderer) => {
        this.#renderer = renderer;
      };
      /**
      * `.header()` can set headers.
      *
      * @see {@link https://hono.dev/docs/api/context#header}
      *
      * @example
      * ```ts
      * app.get('/welcome', (c) => {
      *   // Set headers
      *   c.header('X-Message', 'Hello!')
      *   c.header('Content-Type', 'text/plain')
      *
      *   // Append multiple headers using the append option (e.g. Vary)
      *   c.header('Vary', 'Accept-Encoding', { append: true })
      *   c.header('Vary', 'User-Agent', { append: true })
      *
      *   return c.body('Thank you for coming')
      * })
      * ```
      */
      header = (name2, value, options) => {
        if (this.finalized && !this.#res.bodyUsed) this.#res = createResponseInstance(this.#res.body, this.#res);
        const headers = this.#res ? this.#res.headers : this.#preparedHeaders ??= new Headers();
        if (value === void 0) headers.delete(name2);
        else if (options?.append) headers.append(name2, value);
        else headers.set(name2, value);
      };
      status = (status) => {
        this.#status = status;
      };
      /**
      * `.set()` can set the value specified by the key.
      *
      * @see {@link https://hono.dev/docs/api/context#set-get}
      *
      * @example
      * ```ts
      * app.use('*', async (c, next) => {
      *   c.set('message', 'Hono is hot!!')
      *   await next()
      * })
      * ```
      */
      set = (key, value) => {
        this.#var ??= /* @__PURE__ */ new Map();
        this.#var.set(key, value);
      };
      /**
      * `.get()` can use the value specified by the key.
      *
      * @see {@link https://hono.dev/docs/api/context#set-get}
      *
      * @example
      * ```ts
      * app.get('/', (c) => {
      *   const message = c.get('message')
      *   return c.text(`The message is "${message}"`)
      * })
      * ```
      */
      get = (key) => {
        return this.#var ? this.#var.get(key) : void 0;
      };
      /**
      * `.var` can access the value of a variable.
      *
      * @see {@link https://hono.dev/docs/api/context#var}
      *
      * @example
      * ```ts
      * const result = c.var.client.oneMethod()
      * ```
      */
      get var() {
        if (!this.#var) return {};
        return Object.fromEntries(this.#var);
      }
      #newResponse(data, arg, headers) {
        let responseHeaders = this.#res ? new Headers(this.#res.headers) : this.#preparedHeaders;
        if (typeof arg === "object" && arg.headers) {
          responseHeaders ??= new Headers();
          for (const [key, value] of new Headers(arg.headers)) if (key === "set-cookie") responseHeaders.append(key, value);
          else responseHeaders.set(key, value);
        }
        if (headers) {
          if (!responseHeaders) {
            let count = 0;
            for (const k in headers) if (++count > 1 || typeof headers[k] !== "string") {
              responseHeaders = new Headers();
              break;
            }
          }
          if (responseHeaders) for (const k in headers) {
            const v = headers[k];
            if (typeof v === "string") responseHeaders.set(k, v);
            else {
              responseHeaders.delete(k);
              for (const v2 of v) responseHeaders.append(k, v2);
            }
          }
        }
        const status = typeof arg === "number" ? arg : arg?.status ?? this.#status;
        return createResponseInstance(data, {
          status,
          headers: responseHeaders ?? headers
        });
      }
      newResponse = (...args) => this.#newResponse(...args);
      /**
      * `.body()` can return the HTTP response.
      * You can set headers with `.header()` and set HTTP status code with `.status`.
      * This can also be set in `.text()`, `.json()` and so on.
      *
      * @see {@link https://hono.dev/docs/api/context#body}
      *
      * @example
      * ```ts
      * app.get('/welcome', (c) => {
      *   // Set headers
      *   c.header('X-Message', 'Hello!')
      *   c.header('Content-Type', 'text/plain')
      *   // Set HTTP status code
      *   c.status(201)
      *
      *   // Return the response body
      *   return c.body('Thank you for coming')
      * })
      * ```
      */
      body = (data, arg, headers) => this.#newResponse(data, arg, headers);
      /**
      * `.text()` can render text as `Content-Type:text/plain`.
      *
      * @see {@link https://hono.dev/docs/api/context#text}
      *
      * @example
      * ```ts
      * app.get('/say', (c) => {
      *   return c.text('Hello!')
      * })
      * ```
      */
      text = (text, arg, headers) => {
        return !this.#preparedHeaders && !this.#status && !arg && !headers && !this.finalized ? new Response(text) : this.#newResponse(text, arg, setDefaultContentType(TEXT_PLAIN, headers));
      };
      /**
      * `.json()` can render JSON as `Content-Type:application/json`.
      *
      * @see {@link https://hono.dev/docs/api/context#json}
      *
      * @example
      * ```ts
      * app.get('/api', (c) => {
      *   return c.json({ message: 'Hello!' })
      * })
      * ```
      */
      json = (object, arg, headers) => {
        return this.#newResponse(JSON.stringify(object), arg, setDefaultContentType("application/json", headers));
      };
      html = (html, arg, headers) => {
        const res = (html2) => this.#newResponse(html2, arg, setDefaultContentType("text/html; charset=UTF-8", headers));
        return typeof html === "object" ? resolveCallback(html, HtmlEscapedCallbackPhase.Stringify, false, {}).then(res) : res(html);
      };
      /**
      * `.redirect()` can Redirect, default status code is 302.
      *
      * @see {@link https://hono.dev/docs/api/context#redirect}
      *
      * @example
      * ```ts
      * app.get('/redirect', (c) => {
      *   return c.redirect('/')
      * })
      * app.get('/redirect-permanently', (c) => {
      *   return c.redirect('/', 301)
      * })
      * ```
      */
      redirect = (location, status) => {
        const locationString = String(location);
        this.header("Location", !/[^\x00-\xFF]/.test(locationString) ? locationString : encodeURI(locationString));
        return this.newResponse(null, status ?? 302);
      };
      /**
      * `.notFound()` can return the Not Found Response.
      *
      * @see {@link https://hono.dev/docs/api/context#notfound}
      *
      * @example
      * ```ts
      * app.get('/notfound', (c) => {
      *   return c.notFound()
      * })
      * ```
      */
      notFound = () => {
        this.#notFoundHandler ??= () => createResponseInstance();
        return this.#notFoundHandler(this);
      };
    };
  }
});

// node_modules/hono/dist/compose.js
var compose;
var init_compose = __esm({
  "node_modules/hono/dist/compose.js"() {
    compose = (middleware, onError, onNotFound) => {
      return (context, next) => {
        let index = -1;
        return dispatch(0);
        async function dispatch(i) {
          if (i <= index) throw new Error("next() called multiple times");
          index = i;
          let res;
          let isError = false;
          let handler;
          if (middleware[i]) {
            handler = middleware[i][0][0];
            context.req.routeIndex = i;
          } else handler = i === middleware.length && next || void 0;
          if (handler) try {
            res = await handler(context, () => dispatch(i + 1));
          } catch (err) {
            if (err instanceof Error && onError) {
              context.error = err;
              res = await onError(err, context);
              isError = true;
            } else throw err;
          }
          else if (context.finalized === false && onNotFound) res = await onNotFound(context);
          if (res && (context.finalized === false || isError)) context.res = res;
          return context;
        }
      };
    };
  }
});

// node_modules/hono/dist/helper/route/index.js
var matchedRoutes, routePath;
var init_route = __esm({
  "node_modules/hono/dist/helper/route/index.js"() {
    init_constants();
    init_url();
    matchedRoutes = (c) => c.req[GET_MATCH_RESULT][0].map(([[, route]]) => route);
    routePath = (c, index) => matchedRoutes(c).at(index ?? c.req.routeIndex)?.path ?? "";
  }
});

// node_modules/hono/dist/router.js
var METHODS, MESSAGE_MATCHER_IS_ALREADY_BUILT, UnsupportedPathError;
var init_router = __esm({
  "node_modules/hono/dist/router.js"() {
    METHODS = [
      "get",
      "post",
      "put",
      "delete",
      "options",
      "patch",
      "query"
    ];
    MESSAGE_MATCHER_IS_ALREADY_BUILT = "Can not add a route since the matcher is already built.";
    UnsupportedPathError = class extends Error {
    };
  }
});

// node_modules/hono/dist/utils/constants.js
var COMPOSED_HANDLER;
var init_constants2 = __esm({
  "node_modules/hono/dist/utils/constants.js"() {
    COMPOSED_HANDLER = "__COMPOSED_HANDLER";
  }
});

// node_modules/hono/dist/utils/mount.js
var countTrailingSlashes, getPathPrefixLength, createMountedRequest;
var init_mount = __esm({
  "node_modules/hono/dist/utils/mount.js"() {
    init_http_exception();
    init_constants();
    init_url();
    countTrailingSlashes = (path) => {
      let index = path.length;
      while (index > 0 && path.charCodeAt(index - 1) === 47) index--;
      return path.length - index;
    };
    getPathPrefixLength = (c, pathPrefix, routePath2) => {
      if (!/[:*]/.test(pathPrefix)) return pathPrefix.length;
      const path = c.req.path;
      const matchResult = c.req[GET_MATCH_RESULT];
      const paramNames = /* @__PURE__ */ new Set();
      let length = 0;
      for (const part of splitRoutingPath(pathPrefix)) {
        if (part[0] === ":" && part.endsWith("}?")) throw new Error(`mount(): Optional regular expression parameters are not supported in "${routePath2}".`);
        const pattern = getPattern(part);
        if (pattern && pattern !== "*") {
          const name2 = pattern[1];
          if (paramNames.has(name2)) throw new Error(`mount(): Duplicate path parameter "${name2}" in "${routePath2}".`);
          paramNames.add(name2);
        }
        if (pattern && pattern !== "*" && pattern[2] !== true) {
          const value = matchResult.length === 2 ? matchResult[1][matchResult[0][c.req.routeIndex][1][pattern[1]]] : matchResult[0][c.req.routeIndex][1][pattern[1]];
          length += value.length + 1;
        } else if (pattern || part.endsWith("*")) {
          const end = path.indexOf("/", length + 1);
          length = end === -1 ? path.length : end;
        } else length += part.length + 1;
      }
      return length;
    };
    createMountedRequest = (c, pathPrefix, routePath2) => {
      if (/[^/]\*$/.test(routePath2)) throw new Error(`mount(): Wildcard must follow "/" in "${routePath2}".`);
      const prefixLength = getPathPrefixLength(c, pathPrefix, routePath2);
      const path = c.req.path.slice(prefixLength) || "/";
      if (prefixLength > c.req.path.length || path[0] !== "/" || /\/(?:\.|%2e){1,2}(?:\/|$)/i.test(path)) throw new HTTPException(400, { message: "Invalid mounted path" });
      const rawUrl = c.req.raw.url;
      if (/^[^/?#]*\/\/[^/?#\\]*[?#\\]/.test(rawUrl)) throw new HTTPException(400, { message: "Invalid mounted path" });
      const rawPathEnd = rawUrl.search(/[?#]/);
      const rawTrailingSlashes = countTrailingSlashes(rawPathEnd === -1 ? rawUrl : rawUrl.slice(0, rawPathEnd));
      if (rawTrailingSlashes > 1 && countTrailingSlashes(c.req.path) === rawTrailingSlashes - 1) throw new HTTPException(400, { message: "Invalid mounted path" });
      const url = new URL(rawUrl);
      url.pathname = path.replace(/[\\\t\n\r]/g, encodeURIComponent);
      if (path.includes("%")) {
        let decoded;
        try {
          decoded = decodeURI(path);
        } catch {
        }
        if (decoded === void 0) {
          if (tryDecode(url.pathname, (value) => decodeURI(value.replace(/%25/g, "%2525"))) !== path) throw new HTTPException(400, { message: "Invalid mounted path" });
        }
      }
      return new Request(url, c.req.raw);
    };
  }
});

// node_modules/hono/dist/hono-base.js
var notFoundHandler, errorHandler, Hono;
var init_hono_base = __esm({
  "node_modules/hono/dist/hono-base.js"() {
    init_compose();
    init_url();
    init_context();
    init_route();
    init_router();
    init_constants2();
    init_mount();
    notFoundHandler = (c) => {
      return c.text("404 Not Found", 404);
    };
    errorHandler = (err, c) => {
      if ("getResponse" in err) {
        const res = err.getResponse();
        return c.newResponse(res.body, res);
      }
      console.error(err);
      return c.text("Internal Server Error", 500);
    };
    Hono = class Hono2 {
      get;
      post;
      put;
      delete;
      options;
      patch;
      query;
      all;
      on;
      use;
      router;
      getPath;
      _basePath = "/";
      #path = "/";
      routes = [];
      constructor(options = {}) {
        [...METHODS, "all"].forEach((method) => {
          this[method] = (args1, ...args) => {
            const methodName = method.toUpperCase();
            if (typeof args1 === "string") this.#path = args1;
            else this.#addRoute(methodName, this.#path, args1);
            args.forEach((handler) => {
              this.#addRoute(methodName, this.#path, handler);
            });
            return this;
          };
        });
        this.on = (method, path, ...handlers) => {
          for (const p of [path].flat()) {
            this.#path = p;
            for (const m of [method].flat()) {
              const methodName = m.toUpperCase();
              for (const handler of handlers) this.#addRoute(methodName, this.#path, handler);
            }
          }
          return this;
        };
        this.use = (arg1, ...handlers) => {
          if (typeof arg1 === "string") this.#path = arg1;
          else {
            this.#path = "*";
            handlers.unshift(arg1);
          }
          handlers.forEach((handler) => {
            this.#addRoute("ALL", this.#path, handler);
          });
          return this;
        };
        const { strict, ...optionsWithoutStrict } = options;
        Object.assign(this, optionsWithoutStrict);
        this.getPath = strict ?? true ? options.getPath ?? getPath : getPathNoStrict;
      }
      #clone() {
        const clone = new Hono2({
          router: this.router,
          getPath: this.getPath
        });
        clone.errorHandler = this.errorHandler;
        clone.#notFoundHandler = this.#notFoundHandler;
        clone.routes = this.routes;
        return clone;
      }
      #notFoundHandler = notFoundHandler;
      errorHandler = errorHandler;
      /**
      * `.route()` allows grouping other Hono instance in routes.
      *
      * @see {@link https://hono.dev/docs/api/routing#grouping}
      *
      * @param {string} path - base Path
      * @param {Hono} app - other Hono instance
      * @returns {Hono} routed Hono instance
      *
      * @example
      * ```ts
      * const app = new Hono()
      * const app2 = new Hono()
      *
      * app2.get("/user", (c) => c.text("user"))
      * app.route("/api", app2) // GET /api/user
      * ```
      */
      route(path, app2) {
        const subApp = this.basePath(path);
        app2.routes.map((r) => {
          let handler;
          if (app2.errorHandler === errorHandler) handler = r.handler;
          else {
            handler = async (c, next) => (await compose([], app2.errorHandler)(c, () => r.handler(c, next))).res;
            handler[COMPOSED_HANDLER] = r.handler;
          }
          subApp.#addRoute(r.method, r.path, handler, r.basePath);
        });
        return this;
      }
      /**
      * `.basePath()` allows base paths to be specified.
      *
      * @see {@link https://hono.dev/docs/api/routing#base-path}
      *
      * @param {string} path - base Path
      * @returns {Hono} changed Hono instance
      *
      * @example
      * ```ts
      * const api = new Hono().basePath('/api')
      * ```
      */
      basePath(path) {
        const subApp = this.#clone();
        subApp._basePath = mergePath(this._basePath, path);
        return subApp;
      }
      /**
      * `.onError()` handles an error and returns a customized Response.
      *
      * @see {@link https://hono.dev/docs/api/hono#error-handling}
      *
      * @param {ErrorHandler} handler - request Handler for error
      * @returns {Hono} changed Hono instance
      *
      * @example
      * ```ts
      * app.onError((err, c) => {
      *   console.error(`${err}`)
      *   return c.text('Custom Error Message', 500)
      * })
      * ```
      */
      onError = (handler) => {
        this.errorHandler = handler;
        return this;
      };
      /**
      * `.notFound()` allows you to customize a Not Found Response.
      *
      * @see {@link https://hono.dev/docs/api/hono#not-found}
      *
      * @param {NotFoundHandler} handler - request handler for not-found
      * @returns {Hono} changed Hono instance
      *
      * @example
      * ```ts
      * app.notFound((c) => {
      *   return c.text('Custom 404 Message', 404)
      * })
      * ```
      */
      notFound = (handler) => {
        this.#notFoundHandler = handler;
        return this;
      };
      /**
      * `.mount()` allows you to mount applications built with other frameworks into your Hono application.
      *
      * @deprecated Use `mount()` from `hono/mount` instead. `.mount()` will be removed in v5.
      *
      * @see {@link https://hono.dev/docs/api/hono#mount}
      *
      * @param {string} path - base Path
      * @param {Function} applicationHandler - other Request Handler
      * @param {MountOptions} [options] - options of `.mount()`
      * @returns {Hono} mounted Hono instance
      * @throws {Error} If automatic request rewriting encounters duplicate path parameter names or an optional regular expression parameter.
      * @throws {HTTPException} With status 400 if automatic request rewriting cannot safely preserve the routed path.
      *
      * @example
      * ```ts
      * import { Router as IttyRouter } from 'itty-router'
      * import { Hono } from 'hono'
      * // Create itty-router application
      * const ittyRouter = IttyRouter()
      * // GET /itty-router/hello
      * ittyRouter.get('/hello', () => new Response('Hello from itty-router'))
      *
      * const app = new Hono()
      * app.mount('/itty-router', ittyRouter.handle)
      * ```
      *
      * @example
      * ```ts
      * const app = new Hono()
      * // Send the request to another application without modification.
      * app.mount('/app', anotherApp, {
      *   replaceRequest: (req) => req,
      * })
      * ```
      */
      mount(path, applicationHandler, options) {
        let replaceRequest;
        let optionHandler;
        if (options) {
          if (typeof options === "function") optionHandler = options;
          else {
            optionHandler = options.optionHandler;
            if (options.replaceRequest === false) replaceRequest = (request) => request;
            else replaceRequest = options.replaceRequest;
          }
        }
        const getOptions = optionHandler ? (c) => {
          const options2 = optionHandler(c);
          return Array.isArray(options2) ? options2 : [options2];
        } : (c) => {
          let executionContext = void 0;
          try {
            executionContext = c.executionCtx;
          } catch {
          }
          return [c.env, executionContext];
        };
        const defaultReplaceRequest = (c) => {
          const mountedRoutePath = routePath(c);
          return createMountedRequest(c, mountedRoutePath.replace(/\/?\*$/, ""), mountedRoutePath);
        };
        const handler = async (c, next) => {
          const res = await applicationHandler(replaceRequest ? replaceRequest(c.req.raw) : defaultReplaceRequest(c), ...getOptions(c));
          if (res) return res;
          await next();
        };
        this.#addRoute("ALL", mergePath(path, "*"), handler);
        return this;
      }
      #addRoute(method, path, handler, baseRoutePath) {
        path = mergePath(this._basePath, path);
        const r = {
          basePath: baseRoutePath !== void 0 ? mergePath(this._basePath, baseRoutePath) : this._basePath,
          path,
          method,
          handler
        };
        this.router.add(method, path, [handler, r]);
        this.routes.push(r);
      }
      #handleError(err, c) {
        if (err instanceof Error) return this.errorHandler(err, c);
        throw err;
      }
      #dispatch(request, executionCtx, env, method) {
        if (method === "HEAD") return (async () => new Response(null, await this.#dispatch(request, executionCtx, env, "GET")))();
        const path = this.getPath(request, { env });
        const matchResult = this.router.match(method, path);
        const c = new Context(request, {
          path,
          matchResult,
          env,
          executionCtx,
          notFoundHandler: this.#notFoundHandler
        });
        if (matchResult[0].length === 1) {
          let res;
          try {
            res = matchResult[0][0][0][0](c, async () => {
              c.res = await this.#notFoundHandler(c);
            });
          } catch (err) {
            return this.#handleError(err, c);
          }
          return res instanceof Promise ? res.then((resolved) => resolved || (c.finalized ? c.res : this.#notFoundHandler(c))).catch((err) => this.#handleError(err, c)) : res ?? this.#notFoundHandler(c);
        }
        const composed = compose(matchResult[0], this.errorHandler, this.#notFoundHandler);
        return (async () => {
          try {
            const context = await composed(c);
            if (!context.finalized) throw new Error("Context is not finalized. Did you forget to return a Response object or `await next()`?");
            return context.res;
          } catch (err) {
            return this.#handleError(err, c);
          }
        })();
      }
      /**
      * `.fetch()` will be entry point of your app.
      *
      * @see {@link https://hono.dev/docs/api/hono#fetch}
      *
      * @param {Request} request - request Object of request
      * @param {Env} env - env Object
      * @param {ExecutionContext} executionCtx - context of execution
      * @returns {Response | Promise<Response>} response of request
      *
      */
      fetch = (request, ...rest) => {
        return this.#dispatch(request, rest[1], rest[0], request.method);
      };
      /**
      * `.request()` is a useful method for testing.
      * You can pass a URL or pathname to send a GET request.
      * app will return a Response object.
      * ```ts
      * test('GET /hello is ok', async () => {
      *   const res = await app.request('/hello')
      *   expect(res.status).toBe(200)
      * })
      * ```
      * @see https://hono.dev/docs/api/hono#request
      */
      request = (input, requestInit, Env, executionCtx) => {
        if (input instanceof Request) return this.fetch(requestInit ? new Request(input, requestInit) : input, Env, executionCtx);
        input = input.toString();
        return this.fetch(new Request(/^https?:\/\//.test(input) ? input : `http://localhost${mergePath("/", input)}`, requestInit), Env, executionCtx);
      };
      /**
      * `.fire()` automatically adds a global fetch event listener.
      * This can be useful for environments that adhere to the Service Worker API, such as non-ES module Cloudflare Workers.
      * @deprecated
      * Use `fire` from `hono/service-worker` instead.
      * ```ts
      * import { Hono } from 'hono'
      * import { fire } from 'hono/service-worker'
      *
      * const app = new Hono()
      * // ...
      * fire(app)
      * ```
      * @see https://hono.dev/docs/api/hono#fire
      * @see https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API
      * @see https://developers.cloudflare.com/workers/reference/migrate-to-module-workers/
      */
      fire = () => {
        addEventListener("fetch", (event) => {
          event.respondWith(this.#dispatch(event.request, event, void 0, event.request.method));
        });
      };
    };
  }
});

// node_modules/hono/dist/router/utils.js
var createNullObject;
var init_utils = __esm({
  "node_modules/hono/dist/router/utils.js"() {
    createNullObject = () => /* @__PURE__ */ Object.create(null);
  }
});

// node_modules/hono/dist/router/reg-exp-router/matcher.js
function match(method, path) {
  const matchers = this.buildAllMatchers();
  const match2 = (method2, path2) => {
    const matcher = matchers[method2] || matchers["ALL"];
    const staticMatch = matcher[2][path2];
    if (staticMatch) return staticMatch;
    const match3 = path2.match(matcher[0]);
    if (!match3) return [[], emptyParam];
    const index = match3.indexOf("", 1);
    return [matcher[1][index], match3];
  };
  this.match = match2;
  return match2(method, path);
}
var emptyParam;
var init_matcher = __esm({
  "node_modules/hono/dist/router/reg-exp-router/matcher.js"() {
    init_router();
    emptyParam = [];
  }
});

// node_modules/hono/dist/router/reg-exp-router/node.js
function compareKey(a, b) {
  if (a.length === 1) return b.length === 1 ? a < b ? -1 : 1 : -1;
  if (b.length === 1) return 1;
  if (a === "[^]*" || a === "(?:|/[^]*)") return b === "[^]*" ? -1 : 1;
  else if (b === "[^]*" || b === "(?:|/[^]*)") return -1;
  if (a === "[^/]+") return 1;
  else if (b === "[^/]+") return -1;
  return a.length === b.length ? a < b ? -1 : 1 : b.length - a.length;
}
var LABEL_REG_EXP_STR, ONLY_WILDCARD_REG_EXP_STR, TAIL_WILDCARD_REG_EXP_STR, PATH_ERROR, regExpMetaChars, Node;
var init_node = __esm({
  "node_modules/hono/dist/router/reg-exp-router/node.js"() {
    init_utils();
    LABEL_REG_EXP_STR = "[^/]+";
    ONLY_WILDCARD_REG_EXP_STR = "[^]*";
    TAIL_WILDCARD_REG_EXP_STR = "(?:|/[^]*)";
    PATH_ERROR = Symbol();
    regExpMetaChars = /* @__PURE__ */ new Set(".\\+*[^]$()");
    Node = class Node2 {
      #index;
      #varIndex;
      #children = createNullObject();
      insert(tokens, index, paramMap, context, keys) {
        let node = this;
        for (let i = 0, len = tokens.length; i < len; i++) {
          const token = tokens[i];
          const pattern = token.length === 1 ? token === "*" ? i === len - 1 ? [
            "",
            "",
            ONLY_WILDCARD_REG_EXP_STR
          ] : [
            "",
            "",
            LABEL_REG_EXP_STR
          ] : null : token === "/*" ? [
            "",
            "",
            TAIL_WILDCARD_REG_EXP_STR
          ] : token.match(/^\:([^\{\}]+)(?:\{(.+)\})?$/);
          let nextNode;
          if (pattern) {
            const name2 = pattern[1];
            let regexpStr = pattern[2] || "[^/]+";
            if (name2 && pattern[2]) {
              if (new RegExp(regexpStr).test("")) throw PATH_ERROR;
              regexpStr = regexpStr.replace(/^\((?!\?:)(?=[^)]+\)$)/, "(?:");
              if (/\((?!\?:)/.test(regexpStr)) throw PATH_ERROR;
              if (regexpStr.length === 1 && regExpMetaChars.has(regexpStr)) throw PATH_ERROR;
            }
            keys.push(regexpStr);
            nextNode = node.#children[regexpStr];
            if (!nextNode) {
              if (regexpStr !== "[^]*" && regexpStr !== "(?:|/[^]*)") {
                for (const k in node.#children) if ((regexpStr.length > 1 || k.length > 1) && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
              }
              nextNode = node.#children[regexpStr] = new Node2();
            }
            if (name2 !== "") {
              nextNode.#varIndex ??= context.varIndex++;
              paramMap.push([name2, nextNode.#varIndex]);
            }
          } else {
            keys.push(token);
            nextNode = node.#children[token];
            if (!nextNode) {
              for (const k in node.#children) if (k.length > 1 && k !== "[^]*" && k !== "(?:|/[^]*)") throw PATH_ERROR;
              nextNode = node.#children[token] = new Node2();
            }
          }
          node = nextNode;
        }
        if (node.#index !== void 0) throw PATH_ERROR;
        node.#index = index;
      }
      buildRegExpStr() {
        const strList = Object.keys(this.#children).sort(compareKey).map((k) => {
          const c = this.#children[k];
          const childStr = c.buildRegExpStr();
          return childStr === "" ? "" : (typeof c.#varIndex === "number" ? `(${k})@${c.#varIndex}` : regExpMetaChars.has(k) ? `\\${k}` : k) + childStr;
        }).filter(Boolean);
        if (typeof this.#index === "number" && this.#index !== -1) strList.unshift(`#${this.#index}`);
        if (strList.length === 0) return "";
        if (strList.length === 1) return strList[0];
        return "(?:" + strList.join("|") + ")";
      }
    };
  }
});

// node_modules/hono/dist/router/reg-exp-router/trie.js
var Trie;
var init_trie = __esm({
  "node_modules/hono/dist/router/reg-exp-router/trie.js"() {
    init_utils();
    init_node();
    Trie = class {
      #context = { varIndex: 0 };
      #root = new Node();
      #index = 0;
      paths = createNullObject();
      insert(path, isStatic) {
        const keys = [];
        if (isStatic) {
          this.#root.insert(path.split(""), -1, [], this.#context, keys);
          this.paths[path] = [
            -1,
            [],
            keys
          ];
          return;
        }
        const paramAssoc = [];
        const groups = [];
        let markedPath = path;
        for (let i = 0; ; ) {
          let replaced = false;
          markedPath = markedPath.replace(/\{(?:\{[\d,]+\}|[^}])+\}/g, (m) => {
            const mark = `@\\${i}`;
            groups[i] = [mark, m];
            i++;
            replaced = true;
            return mark;
          });
          if (!replaced) break;
        }
        const tokens = markedPath.match(/(?::[^\/]+)|(?:\/\*$)|./gs) || [];
        for (let i = groups.length - 1; i >= 0; i--) {
          const [mark] = groups[i];
          for (let j = tokens.length - 1; j >= 0; j--) if (tokens[j].indexOf(mark) !== -1) {
            tokens[j] = tokens[j].replace(mark, groups[i][1]);
            break;
          }
        }
        this.#root.insert(tokens, this.#index, paramAssoc, this.#context, keys);
        this.paths[path] = [
          this.#index++,
          paramAssoc,
          keys
        ];
      }
      buildRegExp() {
        let regexp = this.#root.buildRegExpStr();
        if (regexp === "") return [
          /^$/,
          [],
          []
        ];
        let captureIndex = 0;
        const indexReplacementMap = [];
        const paramReplacementMap = [];
        regexp = regexp.replace(/#(\d+)|@(\d+)|\.\*\$/g, (_, handlerIndex, paramIndex) => {
          if (handlerIndex !== void 0) {
            indexReplacementMap[++captureIndex] = Number(handlerIndex);
            return "$()";
          }
          if (paramIndex !== void 0) {
            paramReplacementMap[Number(paramIndex)] = ++captureIndex;
            return "";
          }
          return "";
        });
        return [
          new RegExp(`^${regexp}`),
          indexReplacementMap,
          paramReplacementMap
        ];
      }
    };
  }
});

// node_modules/hono/dist/router/reg-exp-router/router.js
function endsWithWildcard(keys) {
  const tail = keys[keys.length - 1];
  return tail === "[^]*" || tail === "(?:|/[^]*)";
}
function covers(wildcard, target) {
  const last = wildcard.length - 1;
  for (let i = 0; i < last; i++) if (wildcard[i] !== target[i]) return false;
  return wildcard[last] === "[^]*" || target.length === last || target[last] === "/";
}
var RegExpRouter;
var init_router2 = __esm({
  "node_modules/hono/dist/router/reg-exp-router/router.js"() {
    init_url();
    init_router();
    init_utils();
    init_matcher();
    init_node();
    init_trie();
    RegExpRouter = class {
      name = "RegExpRouter";
      #handlers;
      #tries;
      constructor() {
        this.#handlers = { ["ALL"]: [] };
        this.#tries = { ["ALL"]: new Trie() };
      }
      #insertPath(method, path) {
        try {
          this.#tries[method].insert(path, !/\*|\/:/.test(path));
        } catch (e) {
          throw e === PATH_ERROR ? new UnsupportedPathError(path) : e;
        }
      }
      add(method, path, handler) {
        const handlers = this.#handlers;
        if (!handlers) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
        const tries = this.#tries;
        if (!handlers[method]) {
          tries[method] = new Trie();
          handlers[method] = [...handlers["ALL"]];
          for (const p in tries["ALL"].paths) this.#insertPath(method, p);
        }
        if (path === "/*") path = "*";
        const methods = method === "ALL" ? Object.keys(handlers) : [method];
        const paths = checkOptionalParameter(path) || [path];
        for (const path2 of paths) for (const m of methods) {
          if (!tries[m].paths[path2]) this.#insertPath(m, path2);
          handlers[m].push([handler, path2]);
        }
      }
      match = match;
      buildAllMatchers() {
        const matchers = createNullObject();
        for (const method of Object.keys(this.#handlers)) matchers[method] = this.#buildMatcher(method);
        this.#handlers = this.#tries = void 0;
        return matchers;
      }
      #buildMatcher(method) {
        const handlers = this.#handlers[method];
        const trie = this.#tries[method];
        const staticMap = createNullObject();
        const handlerData = [];
        const [regexp, indexReplacementMap, paramReplacementMap] = trie.buildRegExp();
        const own = createNullObject();
        const entries = handlers.map(([h, p], i) => {
          (own[p] ??= []).push(i);
          return [h, trie.paths[p][1].reduceRight((map, [key, varIndex]) => {
            map[key] = paramReplacementMap[varIndex];
            return map;
          }, createNullObject())];
        });
        const wildcards = Object.keys(own).filter((p) => endsWithWildcard(trie.paths[p][2]));
        for (const path in trie.paths) {
          const [index, , keys] = trie.paths[path];
          const indexes = [...own[path]];
          for (const p of wildcards) if (p !== path && covers(trie.paths[p][2], keys)) indexes.push(...own[p]);
          const data = indexes.sort((a, b) => a - b).map((i) => entries[i]);
          if (index === -1) {
            const last = Math.max(-1, ...data.flatMap(([, map]) => Object.values(map)));
            staticMap[path] = [data, last === -1 ? emptyParam : path.match(regexp).slice(0, last + 1)];
          } else handlerData[index] = data;
        }
        return [
          regexp,
          indexReplacementMap.map((i) => handlerData[i]),
          staticMap
        ];
      }
    };
  }
});

// node_modules/hono/dist/router/smart-router/router.js
var SmartRouter;
var init_router3 = __esm({
  "node_modules/hono/dist/router/smart-router/router.js"() {
    init_router();
    SmartRouter = class {
      name = "SmartRouter";
      #routers = [];
      #routes = [];
      constructor(init2) {
        this.#routers = init2.routers;
      }
      add(method, path, handler) {
        if (!this.#routes) throw new Error(MESSAGE_MATCHER_IS_ALREADY_BUILT);
        this.#routes.push([
          method,
          path,
          handler
        ]);
      }
      match(method, path) {
        if (!this.#routes) throw new Error("Fatal error");
        const routers = this.#routers;
        const routes = this.#routes;
        const len = routers.length;
        let i = 0;
        let res;
        for (; i < len; i++) {
          const router = routers[i];
          try {
            for (let i2 = 0, len2 = routes.length; i2 < len2; i2++) router.add(...routes[i2]);
            res = router.match(method, path);
          } catch (e) {
            if (e instanceof UnsupportedPathError) continue;
            throw e;
          }
          this.match = router.match.bind(router);
          this.#routers = [router];
          this.#routes = void 0;
          break;
        }
        if (i === len) throw new Error("Fatal error");
        this.name = `SmartRouter + ${this.activeRouter.name}`;
        return res;
      }
      get activeRouter() {
        if (this.#routes || this.#routers.length !== 1) throw new Error("No active router has been determined yet.");
        return this.#routers[0];
      }
    };
  }
});

// node_modules/hono/dist/router/trie-router/node.js
var emptyParams, order, Node3;
var init_node2 = __esm({
  "node_modules/hono/dist/router/trie-router/node.js"() {
    init_url();
    init_router();
    init_utils();
    emptyParams = createNullObject();
    order = 0;
    Node3 = class Node4 {
      #methods = [];
      #children = createNullObject();
      #patterns = [];
      #pattern;
      #params = emptyParams;
      insert(method, path, handler) {
        let curNode = this;
        const parts = splitRoutingPath(path);
        const possibleKeys = /* @__PURE__ */ new Set();
        let i = 0;
        for (const p of parts) {
          const nextP = parts[++i];
          const pattern = getPattern(p, nextP) || (nextP === void 0 && p && p.indexOf("*") === p.length - 1 ? p : null);
          const isParam = Array.isArray(pattern);
          const key = isParam ? pattern[0] : pattern || p;
          const child = curNode.#children[key] ||= new Node4();
          if (pattern && !child.#pattern) {
            child.#pattern = pattern;
            curNode.#patterns.push(child);
          }
          curNode = child;
          if (isParam) possibleKeys.add(pattern[1]);
        }
        const methodMap = createNullObject();
        methodMap[method] = {
          handler,
          possibleKeys: [...possibleKeys],
          score: ++order
        };
        curNode.#methods.push(methodMap);
      }
      #pushHandlerSets(handlerSets, node, method, nodeParams, params) {
        for (let i = 0, len = node.#methods.length; i < len; i++) {
          const m = node.#methods[i];
          const handlerSet = m[method] || m["ALL"];
          if (handlerSet) {
            handlerSet.params = createNullObject();
            handlerSets.push(handlerSet);
            for (let i2 = 0, len2 = handlerSet.possibleKeys.length; i2 < len2; i2++) {
              const key = handlerSet.possibleKeys[i2];
              handlerSet.params[key] = params?.[key] && !i2 ? params[key] : nodeParams[key] ?? params?.[key];
            }
          }
        }
      }
      search(method, path) {
        const handlerSets = [];
        this.#params = emptyParams;
        let curNodes = [this];
        const parts = splitPath(path);
        const curNodesQueue = [];
        const len = parts.length;
        let partOffsets = null;
        for (let i = 0; i < len; i++) {
          const part = parts[i];
          const isLast = i === len - 1;
          const tempNodes = [];
          for (let j = 0, len2 = curNodes.length; j < len2; j++) {
            const node = curNodes[j];
            const nextNode = node.#children[part];
            if (nextNode) {
              nextNode.#params = node.#params;
              if (isLast) {
                if (nextNode.#children["*"]) this.#pushHandlerSets(handlerSets, nextNode.#children["*"], method, node.#params);
                this.#pushHandlerSets(handlerSets, nextNode, method, node.#params);
              } else tempNodes.push(nextNode);
            }
            for (const child of node.#patterns) {
              const pattern = child.#pattern;
              const params = node.#params === emptyParams ? {} : { ...node.#params };
              if (typeof pattern === "string") {
                if (pattern === "*" || part.startsWith(pattern.slice(0, -1))) {
                  this.#pushHandlerSets(handlerSets, child, method, node.#params);
                  if (pattern === "*") {
                    child.#params = params;
                    tempNodes.push(child);
                  }
                }
                continue;
              }
              const [, name2, matcher] = pattern;
              if (!part && matcher === true) continue;
              if (matcher !== true) {
                if (!partOffsets) {
                  partOffsets = [];
                  let offset = path[0] === "/" ? 1 : 0;
                  for (let p = 0; p < len; p++) {
                    partOffsets[p] = offset;
                    offset += parts[p].length + 1;
                  }
                }
                const restPathString = path.slice(partOffsets[i]);
                const m = matcher.exec(restPathString);
                if (m) {
                  if (!Object.hasOwn(params, name2)) params[name2] = m[0];
                  this.#pushHandlerSets(handlerSets, child, method, node.#params, params);
                  if (m[0].length === restPathString.length && child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, node.#params, params);
                  for (const _ in child.#children) {
                    child.#params = params;
                    const componentCount = m[0].match(/\//g)?.length ?? 0;
                    (curNodesQueue[componentCount] ||= []).push(child);
                    break;
                  }
                  continue;
                }
              }
              if (matcher === true || matcher.test(part)) {
                if (!Object.hasOwn(params, name2)) params[name2] = part;
                if (isLast) {
                  this.#pushHandlerSets(handlerSets, child, method, params, node.#params);
                  if (child.#children["*"]) this.#pushHandlerSets(handlerSets, child.#children["*"], method, params, node.#params);
                } else {
                  child.#params = params;
                  tempNodes.push(child);
                }
              }
            }
          }
          const shifted = curNodesQueue.shift();
          curNodes = shifted ? tempNodes.concat(shifted) : tempNodes;
        }
        if (handlerSets[1]) handlerSets.sort((a, b) => {
          return a.score - b.score;
        });
        return [handlerSets.map(({ handler, params }) => [handler, params])];
      }
    };
  }
});

// node_modules/hono/dist/router/trie-router/router.js
var TrieRouter;
var init_router4 = __esm({
  "node_modules/hono/dist/router/trie-router/router.js"() {
    init_url();
    init_node2();
    TrieRouter = class {
      name = "TrieRouter";
      #node = new Node3();
      add(method, path, handler) {
        for (const result of checkOptionalParameter(path) || [path]) this.#node.insert(method, result, handler);
      }
      match(method, path) {
        return this.#node.search(method, path);
      }
    };
  }
});

// node_modules/hono/dist/router/trie-router/index.js
var init_trie_router = __esm({
  "node_modules/hono/dist/router/trie-router/index.js"() {
    init_router4();
  }
});

// node_modules/hono/dist/hono.js
var Hono3;
var init_hono = __esm({
  "node_modules/hono/dist/hono.js"() {
    init_hono_base();
    init_router2();
    init_router3();
    init_router4();
    init_trie_router();
    Hono3 = class extends Hono {
      /**
      * Creates an instance of the Hono class.
      *
      * @param options - Optional configuration options for the Hono instance.
      */
      constructor(options = {}) {
        super(options);
        this.router = options.router ?? new SmartRouter({ routers: [new RegExpRouter(), new TrieRouter()] });
      }
    };
  }
});

// node_modules/hono/dist/index.js
var init_dist = __esm({
  "node_modules/hono/dist/index.js"() {
    init_context();
    init_hono();
  }
});

// worker/catalog.ts
var CATEGORY_LABELS, CATALOG;
var init_catalog = __esm({
  "worker/catalog.ts"() {
    "use strict";
    CATEGORY_LABELS = {
      accounts: "Minecraft Accounts",
      capes: "Minecraft Capes",
      discord: "Discord Items"
    };
    CATALOG = [
      {
        id: "minecraft-account",
        slug: "minecraft-account",
        name: "Minecraft Account",
        category: "accounts",
        price: 800,
        image: "/images/art/minecraft-account.webp",
        stock: 24,
        featured: 1,
        delivery: "manual",
        deliveryNote: "Full login handover on Discord after payment is verified. You receive the account, recovery details and a short security walkthrough.",
        description: "A clean Minecraft: Java Edition account, ready to play the moment it reaches you. Every account in this batch is checked by hand for login health, profile history and recovery status before it is listed \u2014 no recycled credentials, no surprises at the launcher.",
        features: [
          "Java Edition access with verified login",
          "Fresh recovery details transferred to you",
          "Guided handover on Discord, step by step",
          "Replacement cover if the account fails within 72 hours"
        ],
        sortOrder: 1
      },
      {
        id: "copper-cape",
        slug: "copper-cape",
        name: "Copper Cape",
        category: "capes",
        price: 15,
        image: "/images/art/copper-cape.webp",
        stock: 40,
        featured: 0,
        delivery: "instant",
        deliveryNote: "Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.",
        description: "Warm, minimal and quietly confident. The Copper Cape pairs a burnished orange field with a fine ink border, built to read clearly at every render distance without shouting across the server.",
        features: [
          "64x32 cape texture, optimized for Java Edition",
          "Bold silhouette that reads from a distance",
          "Instant download after payment clears",
          "Compatible with OptiFine and cape mods"
        ],
        sortOrder: 2
      },
      {
        id: "aurora-cape",
        slug: "aurora-cape",
        name: "Aurora Cape",
        category: "capes",
        price: 15,
        image: "/images/art/aurora-cape.webp",
        stock: 38,
        featured: 1,
        delivery: "instant",
        deliveryNote: "Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.",
        description: "A slow drift of light across a midnight field. The Aurora Cape is our most requested design \u2014 soft bands, a restrained palette and a drape that catches the eye the moment you move.",
        features: [
          "Hand-tuned gradient banding, no banding artifacts",
          "Works with OptiFine and popular cape mods",
          "Delivered instantly after verified payment",
          "Free re-issue if the file ever fails to load"
        ],
        sortOrder: 3
      },
      {
        id: "home-cape",
        slug: "home-cape",
        name: "Home Cape",
        category: "capes",
        price: 30,
        image: "/images/art/home-cape.webp",
        stock: 25,
        featured: 0,
        delivery: "instant",
        deliveryNote: "Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.",
        description: "Made for the players who build more than they fight. The Home Cape is a calm, architectural design with a lantern motif \u2014 the one you wear while the base finally comes together.",
        features: [
          "Original motif, exclusive to BlackHole",
          "Clean edges at 1x and 2x render scale",
          "Setup walkthrough included",
          "Instant delivery after verified payment"
        ],
        sortOrder: 4
      },
      {
        id: "builder-cape",
        slug: "builder-cape",
        name: "Builder Cape",
        category: "capes",
        price: 15,
        image: "/images/art/builder-cape.webp",
        stock: 33,
        featured: 0,
        delivery: "instant",
        deliveryNote: "Cape design and setup guidance are sent right after payment. We never ask for your Minecraft or Microsoft password.",
        description: "Structured lines, a hard ink edge and a single accent of burnt orange. The Builder Cape is a nod to the scaffolding, the grid and the long night before the render.",
        features: [
          "Geometric design with crisp pixel alignment",
          "Optimized 64x32 texture sheet",
          "Instant delivery after verified payment",
          "Works with OptiFine and cape mods"
        ],
        sortOrder: 5
      },
      {
        id: "optifine-cape",
        slug: "optifine-cape",
        name: "OptiFine Cape",
        category: "capes",
        price: 35,
        image: "/images/art/optifine-cape.webp",
        stock: 30,
        featured: 1,
        delivery: "instant",
        deliveryNote: "Delivered with OptiFine cape setup guidance on Discord. We never ask for your Microsoft or Minecraft password.",
        description: "A cape built for the OptiFine pipeline: correct proportions, no transparency leaks, and a look that stays sharp whether you play on a laptop or a 4K monitor. Includes a written setup guide for linking the cape to your profile.",
        features: [
          "OptiFine-ready texture and configuration",
          "Step-by-step setup instructions included",
          "Instant delivery after verified payment",
          "Support on Discord if the link does not appear"
        ],
        sortOrder: 6
      },
      {
        id: "menace-cape",
        slug: "menace-cape",
        name: "Menace Cape",
        category: "capes",
        price: 200,
        image: "/images/art/menace-cape.webp",
        stock: 12,
        featured: 0,
        delivery: "instant",
        deliveryNote: "Premium cape design with priority setup support on Discord after verified payment.",
        description: "The loudest thing we make. Menace is a high-contrast statement cape \u2014 heavy ink fields, a torn silhouette and a molten orange core. Limited runs, and we do not restock the exact drop twice.",
        features: [
          "Limited-run premium design",
          "High-contrast ink and burnt orange palette",
          "Priority setup support on Discord",
          "Instant delivery after verified payment"
        ],
        sortOrder: 7
      },
      {
        id: "purple-heart-cape",
        slug: "purple-heart-cape",
        name: "Purple Heart Cape",
        category: "capes",
        price: 1300,
        image: "/images/art/purple-heart-cape.webp",
        stock: 5,
        featured: 1,
        delivery: "instant",
        deliveryNote: "Our rarest cape. Delivered with a signed design file and priority setup support on Discord after verified payment.",
        description: "Our rarest piece. The Purple Heart Cape is a collector design \u2014 deep layered shading, a fine heart seal and a finish that only reads properly in motion. Five available per drop, each order handled personally.",
        features: [
          "Collector-grade, strictly limited design",
          "Layered shading with a fine heart seal",
          "Priority support and personal handover",
          "Instant delivery after verified payment"
        ],
        sortOrder: 8
      },
      {
        id: "nitro-1-month-gift",
        slug: "nitro-1-month-gift",
        name: "1 Month Nitro Gift Link",
        category: "discord",
        price: 800,
        image: "/images/art/nitro-1-month-gift.webp",
        stock: 20,
        featured: 1,
        delivery: "key",
        deliveryNote: "A one-month Discord Nitro gift link is delivered to your order page after payment is verified. Redeem it on your own Discord account \u2014 we never ask for your login.",
        description: "One month of Discord Nitro as a ready-to-redeem gift link. Delivered to your order page as soon as the payment is confirmed, so you can claim it on your own account without sharing a password.",
        features: [
          "Full one month of Discord Nitro",
          "Delivered as a private redeem link",
          "Works on desktop, browser and mobile",
          "Replacement if the link arrives invalid"
        ],
        sortOrder: 9
      },
      {
        id: "nitro-3-month-promo",
        slug: "nitro-3-month-promo",
        name: "3 Month Nitro Promo",
        category: "discord",
        price: 300,
        image: "/images/art/nitro-3-month-promo.webp",
        stock: 20,
        featured: 0,
        delivery: "key",
        deliveryNote: "Promo link plus claim assistance on Discord after verified payment. Claim assistance is optional and never requires your password.",
        description: "A three-month Nitro promotion with claim assistance included. Our team walks you through eligibility and redemption on Discord \u2014 you paste the link, you keep control of the account.",
        features: [
          "Three months of Nitro at a promo rate",
          "Claim assistance from our team",
          "No password or account credentials needed",
          "Delivered right after payment is verified"
        ],
        sortOrder: 10
      },
      {
        id: "nitro-3-month-link",
        slug: "nitro-3-month-link",
        name: "3 Month Nitro Promo \u2014 Link Only",
        category: "discord",
        price: 100,
        image: "/images/art/nitro-3-month-link.webp",
        stock: 50,
        featured: 0,
        delivery: "key",
        deliveryNote: "A three-month Nitro promo link is delivered to your order page after payment is verified. No account access is requested.",
        description: "The link-only option for players who already know their way around a Nitro promo. A verified three-month promo link, delivered instantly to your order page. Self-serve, no assistance call needed.",
        features: [
          "Three-month Nitro promo link",
          "Instant self-serve delivery",
          "Lowest price in the Discord range",
          "Support available if the claim fails"
        ],
        sortOrder: 11
      }
    ];
  }
});

// worker/util.ts
function randomId(bytes = 9) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
}
function randomDigits(length = 4) {
  const buf = new Uint8Array(length);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => String(b % 10)).join("");
}
function normalizeEmail(value) {
  return value.trim().toLowerCase();
}
function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}
function cleanText(value, max = 500) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}
function toInt(value, fallback = 0) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) ? n : fallback;
}
function orderNumber(date = /* @__PURE__ */ new Date()) {
  const y = String(date.getUTCFullYear()).slice(2);
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `BH-${y}${m}${d}-${randomDigits(6)}`;
}
function b64url(input) {
  let bytes;
  if (typeof input === "string") bytes = new TextEncoder().encode(input);
  else if (input instanceof Uint8Array) bytes = input;
  else bytes = new Uint8Array(input);
  let binary = "";
  bytes.forEach((b) => binary += String.fromCharCode(b));
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(value) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/");
  return atob(padded);
}
function safeJsonParse(value, fallback) {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}
var nowIso;
var init_util = __esm({
  "worker/util.ts"() {
    "use strict";
    nowIso = () => (/* @__PURE__ */ new Date()).toISOString();
  }
});

// node_modules/hono/dist/utils/cookie.js
var validCookieNameRegEx, relaxedCookieNameRegEx, validCookieValueRegEx, trimCookieWhitespace, parse, _serialize, serialize;
var init_cookie = __esm({
  "node_modules/hono/dist/utils/cookie.js"() {
    init_url();
    validCookieNameRegEx = /^[\w!#$%&'*.^`|~+-]+$/;
    relaxedCookieNameRegEx = /^[!#-:<>-[\]-~]+$/;
    validCookieValueRegEx = /^[ !#-:<-[\]-~]*$/;
    trimCookieWhitespace = (value) => {
      let start = 0;
      let end = value.length;
      while (start < end) {
        const charCode = value.charCodeAt(start);
        if (charCode !== 32 && charCode !== 9) break;
        start++;
      }
      while (end > start) {
        const charCode = value.charCodeAt(end - 1);
        if (charCode !== 32 && charCode !== 9) break;
        end--;
      }
      return start === 0 && end === value.length ? value : value.slice(start, end);
    };
    parse = (cookie, name2) => {
      if (name2 && cookie.indexOf(name2) === -1) return {};
      const pairs = cookie.split(";");
      const parsedCookie = /* @__PURE__ */ Object.create(null);
      for (const pairStr of pairs) {
        const valueStartPos = pairStr.indexOf("=");
        if (valueStartPos === -1) continue;
        const cookieName = trimCookieWhitespace(pairStr.substring(0, valueStartPos));
        if (name2 && name2 !== cookieName || !relaxedCookieNameRegEx.test(cookieName) || cookieName in parsedCookie) continue;
        let cookieValue = trimCookieWhitespace(pairStr.substring(valueStartPos + 1));
        if (cookieValue.length >= 2 && cookieValue.startsWith('"') && cookieValue.endsWith('"')) cookieValue = cookieValue.slice(1, -1);
        if (validCookieValueRegEx.test(cookieValue)) {
          parsedCookie[cookieName] = tryDecodeURIComponent(cookieValue);
          if (name2) break;
        }
      }
      return parsedCookie;
    };
    _serialize = (name2, value, opt = {}) => {
      if (!validCookieNameRegEx.test(name2)) throw new Error("Invalid cookie name");
      let cookie = `${name2}=${value}`;
      if (/^__secure-/i.test(name2) && !opt.secure) throw new Error("__Secure- Cookie must have Secure attributes");
      if (/^__host-/i.test(name2)) {
        if (!opt.secure) throw new Error("__Host- Cookie must have Secure attributes");
        if (opt.path !== "/") throw new Error('__Host- Cookie must have Path attributes with "/"');
        if (opt.domain) throw new Error("__Host- Cookie must not have Domain attributes");
      }
      for (const key of [
        "domain",
        "path",
        "sameSite",
        "priority"
      ]) if (opt[key] && /[;\r\n]/.test(opt[key])) throw new Error(`${key} must not contain ";", "\\r", or "\\n"`);
      if (opt && typeof opt.maxAge === "number" && opt.maxAge >= 0) {
        if (opt.maxAge > 3456e4) throw new Error("Cookies Max-Age SHOULD NOT be greater than 400 days (34560000 seconds) in duration.");
        cookie += `; Max-Age=${opt.maxAge | 0}`;
      }
      if (opt.domain && opt.prefix !== "host") cookie += `; Domain=${opt.domain}`;
      if (opt.path) cookie += `; Path=${opt.path}`;
      if (opt.expires) {
        if (opt.expires.getTime() - Date.now() > 3456e7) throw new Error("Cookies Expires SHOULD NOT be greater than 400 days (34560000 seconds) in the future.");
        cookie += `; Expires=${opt.expires.toUTCString()}`;
      }
      if (opt.httpOnly) cookie += "; HttpOnly";
      if (opt.secure) cookie += "; Secure";
      if (opt.sameSite) cookie += `; SameSite=${opt.sameSite.charAt(0).toUpperCase() + opt.sameSite.slice(1)}`;
      if (opt.priority) cookie += `; Priority=${opt.priority.charAt(0).toUpperCase() + opt.priority.slice(1)}`;
      if (opt.partitioned) {
        if (!opt.secure) throw new Error("Partitioned Cookie must have Secure attributes");
        cookie += "; Partitioned";
      }
      return cookie;
    };
    serialize = (name2, value, opt) => {
      value = encodeURIComponent(value);
      return _serialize(name2, value, opt);
    };
  }
});

// node_modules/hono/dist/helper/cookie/index.js
var getCookie, generateCookie, setCookie, deleteCookie;
var init_cookie2 = __esm({
  "node_modules/hono/dist/helper/cookie/index.js"() {
    init_cookie();
    getCookie = (c, key, prefix) => {
      const cookie = c.req.raw.headers.get("Cookie");
      if (typeof key === "string") {
        if (!cookie) return;
        let finalKey = key;
        if (prefix === "secure") finalKey = "__Secure-" + key;
        else if (prefix === "host") finalKey = "__Host-" + key;
        return parse(cookie, finalKey)[finalKey];
      }
      if (!cookie) return {};
      return parse(cookie);
    };
    generateCookie = (name2, value, opt) => {
      let cookie;
      if (opt?.prefix === "secure") cookie = serialize("__Secure-" + name2, value, {
        path: "/",
        ...opt,
        secure: true
      });
      else if (opt?.prefix === "host") cookie = serialize("__Host-" + name2, value, {
        ...opt,
        path: "/",
        secure: true,
        domain: void 0
      });
      else cookie = serialize(name2, value, {
        path: "/",
        ...opt
      });
      return cookie;
    };
    setCookie = (c, name2, value, opt) => {
      const cookie = generateCookie(name2, value, opt);
      c.header("Set-Cookie", cookie, { append: true });
    };
    deleteCookie = (c, name2, opt) => {
      const deletedCookie = getCookie(c, name2, opt?.prefix);
      setCookie(c, name2, "", {
        ...opt,
        maxAge: 0
      });
      return deletedCookie;
    };
  }
});

// worker/auth.ts
var auth_exports = {};
__export(auth_exports, {
  adminCount: () => adminCount,
  clearLoginAttempts: () => clearLoginAttempts,
  clearSession: () => clearSession,
  createSession: () => createSession,
  currentAdmin: () => currentAdmin,
  decodePayload: () => decodePayload,
  hashPassword: () => hashPassword,
  recordLoginAttempt: () => recordLoginAttempt,
  requireAdmin: () => requireAdmin,
  throttleLogin: () => throttleLogin,
  verifyPassword: () => verifyPassword
});
async function sessionKey(env) {
  const secret = env.SESSION_SECRET || await getSetting(env, "session_secret") || "blackhole-fallback";
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify"
  ]);
}
async function sign(env, value) {
  const key = await sessionKey(env);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return b64url(sig);
}
async function hashPassword(password) {
  const salt = randomId(16);
  const iterations = PBKDF2_ITERATIONS;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations, hash: "SHA-256" },
    key,
    256
  );
  return `pbkdf2$${iterations}$${salt}$${b64url(bits)}`;
}
async function verifyPassword(password, stored) {
  const parts = stored.split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2") return false;
  const iterations = Number(parts[1]);
  const salt = parts[2];
  const expected = parts[3];
  if (!Number.isFinite(iterations) || iterations < 1e4 || iterations > PBKDF2_MAX) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations, hash: "SHA-256" },
    key,
    256
  );
  const actual = b64url(bits);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
async function createSession(c, adminId) {
  const expires = Date.now() + SESSION_TTL_MS;
  const payload = `${adminId}.${expires}`;
  const token = `${payload}.${await sign(c.env, payload)}`;
  const secure = new URL(c.req.url).protocol === "https:";
  setCookie(c, COOKIE, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure,
    path: "/",
    maxAge: SESSION_TTL_MS / 1e3
  });
}
function clearSession(c) {
  deleteCookie(c, COOKIE, { path: "/" });
}
async function currentAdmin(c) {
  const token = getCookie(c, COOKIE);
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [adminId, expires, sig] = parts;
  if (!adminId || !expires || Number(expires) < Date.now()) return null;
  const expected = await sign(c.env, `${adminId}.${expires}`);
  if (expected !== sig) return null;
  const admin = await c.env.DB.prepare("SELECT id, email, password_hash, created_at FROM admins WHERE id = ?").bind(adminId).first();
  return admin ?? null;
}
async function requireAdmin(c, next) {
  const admin = await currentAdmin(c);
  if (!admin) return c.json({ error: "Authentication required" }, 401);
  c.set("admin", admin);
  await next();
}
async function throttleLogin(env, identifier, limit = 8, windowMs = 15 * 60 * 1e3) {
  const since = new Date(Date.now() - windowMs).toISOString();
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_attempts WHERE identifier = ? AND created_at > ?").bind(identifier, since).first();
  return (row?.n ?? 0) < limit;
}
async function recordLoginAttempt(env, identifier) {
  await env.DB.prepare("INSERT INTO login_attempts (id, identifier, created_at) VALUES (?, ?, ?)").bind(randomId(), identifier, nowIso()).run();
}
async function clearLoginAttempts(env, identifier) {
  await env.DB.prepare("DELETE FROM login_attempts WHERE identifier = ?").bind(identifier).run();
}
async function adminCount(env) {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first();
  return row?.n ?? 0;
}
function decodePayload(value) {
  return fromB64url(value);
}
var COOKIE, SESSION_TTL_MS, PBKDF2_ITERATIONS, PBKDF2_MAX;
var init_auth = __esm({
  "worker/auth.ts"() {
    "use strict";
    init_cookie2();
    init_schema();
    init_util();
    COOKIE = "bh_admin";
    SESSION_TTL_MS = 1e3 * 60 * 60 * 12;
    PBKDF2_ITERATIONS = 1e5;
    PBKDF2_MAX = 1e5;
  }
});

// worker/schema.ts
async function syncProductArt(db) {
  const marker = await db.prepare(`SELECT value FROM meta WHERE key = 'product_art_version'`).first();
  if (marker?.value === ART_VERSION) return;
  const stamp = nowIso();
  await db.batch(
    CATALOG.map(
      (p) => db.prepare(`UPDATE products SET image = ?, updated_at = ? WHERE id = ? AND image LIKE '/images/%'`).bind(p.image, stamp, p.id)
    )
  );
  await db.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('product_art_version', ?)`).bind(ART_VERSION).run();
}
async function ensureColumns(env) {
  const info = await env.DB.prepare("PRAGMA table_info(orders)").all();
  const existing = new Set((info.results ?? []).map((row) => row.name));
  const wanted = [
    ["user_id", "TEXT"],
    ["crypto_amount", "TEXT"],
    ["crypto_rate", "TEXT"],
    ["crypto_address", "TEXT"],
    ["crypto_expires_at", "TEXT"],
    ["coupon_code", "TEXT"],
    ["discount", "INTEGER NOT NULL DEFAULT 0"],
    ["payment_invoice_id", "TEXT"]
  ];
  for (const [name2, type] of wanted) {
    if (!existing.has(name2)) await env.DB.exec(`ALTER TABLE orders ADD COLUMN ${name2} ${type}`);
  }
  await env.DB.prepare("CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)").run();
  const stockInfo = await env.DB.prepare("PRAGMA table_info(product_keys)").all();
  const stockCols = new Set((stockInfo.results ?? []).map((row) => row.name));
  if (!stockCols.has("used_at")) {
    await env.DB.exec("ALTER TABLE product_keys ADD COLUMN used_at TEXT");
  }
}
async function seedCategories(db) {
  const count = await db.prepare("SELECT COUNT(*) AS n FROM categories").first();
  if (count && count.n > 0) return;
  const stamp = nowIso();
  const rows = CATALOG.reduce((acc, p) => {
    if (acc.some((r) => r.category === p.category)) return acc;
    acc.push({ category: p.category, label: CATEGORY_LABELS[p.category] ?? p.name });
    return acc;
  }, []);
  const statements = rows.map(
    (r) => db.prepare(
      `INSERT INTO categories (id, slug, name, label, sort_order, active, created_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 1, ?, ?)`
    ).bind(`cat-${r.category}`, r.category, r.label, r.label, stamp, stamp)
  );
  if (statements.length) await db.batch(statements);
}
async function seedProducts(db) {
  const stamp = nowIso();
  const statements = CATALOG.map(
    (p) => db.prepare(
      `INSERT OR IGNORE INTO products
         (id, slug, name, category, price, description, features, image, stock, active, featured, delivery, delivery_note, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
    ).bind(
      p.id,
      p.slug,
      p.name,
      p.category,
      p.price,
      p.description,
      JSON.stringify(p.features),
      p.image,
      p.stock,
      p.featured,
      p.delivery,
      p.deliveryNote,
      p.sortOrder,
      stamp,
      stamp
    )
  );
  if (statements.length) await db.batch(statements);
}
async function seedAdminFromEnv(env) {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) return;
  const existing = await env.DB.prepare("SELECT COUNT(*) AS n FROM admins").first();
  if (existing && existing.n > 0) return;
  const { hashPassword: hashPassword2 } = await Promise.resolve().then(() => (init_auth(), auth_exports));
  const hash = await hashPassword2(env.ADMIN_PASSWORD);
  await env.DB.prepare("INSERT INTO admins (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").bind(randomId(), env.ADMIN_EMAIL.trim().toLowerCase(), hash, nowIso()).run();
}
async function init(env) {
  const statements = SCHEMA_STATEMENTS.map((sql) => env.DB.prepare(sql));
  await env.DB.batch(statements);
  await ensureColumns(env);
  const marker = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'schema_version'`).first();
  if (!marker) {
    const now = nowIso();
    await env.DB.batch([
      env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('schema_version', '1')`),
      env.DB.prepare(`INSERT OR REPLACE INTO meta (key, value) VALUES ('initialized_at', ?)`).bind(now)
    ]);
    await seedProducts(env.DB);
    await seedCategories(env.DB);
  }
  await syncProductArt(env.DB);
  const secret = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'session_secret'`).first();
  if (!secret) {
    await env.DB.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES ('session_secret', ?)`).bind(`${randomId(32)}${randomId(32)}`).run();
  }
  try {
    await seedAdminFromEnv(env);
  } catch (err) {
    console.error("admin bootstrap failed", err);
  }
}
function ensureSchema(env) {
  if (!ready) {
    ready = init(env).catch((err) => {
      ready = null;
      throw err;
    });
  }
  return ready;
}
async function getSetting(env, key) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = ?").bind(key).first();
  return row?.value ?? null;
}
var SCHEMA_STATEMENTS, ready, ART_VERSION;
var init_schema = __esm({
  "worker/schema.ts"() {
    "use strict";
    init_catalog();
    init_util();
    SCHEMA_STATEMENTS = [
      `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
      `CREATE TABLE IF NOT EXISTS admins (
     id TEXT PRIMARY KEY,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS users (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     email TEXT NOT NULL UNIQUE,
     password_hash TEXT NOT NULL,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS products (
     id TEXT PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     category TEXT NOT NULL,
     price INTEGER NOT NULL,
     description TEXT NOT NULL DEFAULT '',
     features TEXT NOT NULL DEFAULT '[]',
     image TEXT NOT NULL DEFAULT '',
     stock INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     featured INTEGER NOT NULL DEFAULT 0,
     delivery TEXT NOT NULL DEFAULT 'manual',
     delivery_note TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS product_keys (
     id TEXT PRIMARY KEY,
     product_id TEXT NOT NULL,
     secret TEXT NOT NULL,
     used INTEGER NOT NULL DEFAULT 0,
     order_id TEXT,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS orders (
     id TEXT PRIMARY KEY,
     order_number TEXT NOT NULL UNIQUE,
     access_token TEXT NOT NULL,
     customer_name TEXT NOT NULL,
     customer_email TEXT NOT NULL,
     customer_discord TEXT,
     subtotal INTEGER NOT NULL,
     total INTEGER NOT NULL,
     currency TEXT NOT NULL DEFAULT 'BDT',
     status TEXT NOT NULL DEFAULT 'pending_payment',
     payment_status TEXT NOT NULL DEFAULT 'unpaid',
     payment_gateway TEXT,
     payment_method TEXT,
     payment_ref TEXT,
     payment_invoice_id TEXT,
     crypto_amount TEXT,
     crypto_rate TEXT,
     crypto_address TEXT,
     crypto_expires_at TEXT,
     paid_at TEXT,
     note TEXT,
     coupon_code TEXT,
     discount INTEGER NOT NULL DEFAULT 0,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS order_items (
     id TEXT PRIMARY KEY,
     order_id TEXT NOT NULL,
     product_id TEXT NOT NULL,
     name TEXT NOT NULL,
     category TEXT NOT NULL,
     unit_price INTEGER NOT NULL,
     qty INTEGER NOT NULL,
     line_total INTEGER NOT NULL,
     delivered_item TEXT
   )`,
      `CREATE TABLE IF NOT EXISTS payment_events (
     id TEXT PRIMARY KEY,
     order_id TEXT,
     gateway TEXT,
     event_type TEXT,
     status TEXT,
     amount INTEGER,
     payload TEXT,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS webhook_events (
     id TEXT PRIMARY KEY,
     gateway TEXT NOT NULL,
     order_number TEXT,
     received_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS support_tickets (
     id TEXT PRIMARY KEY,
     ticket_number TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     email TEXT NOT NULL,
     subject TEXT NOT NULL,
     message TEXT NOT NULL,
     order_number TEXT,
     status TEXT NOT NULL DEFAULT 'open',
     admin_reply TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS email_outbox (
     id TEXT PRIMARY KEY,
     order_id TEXT,
     recipient TEXT NOT NULL,
     subject TEXT NOT NULL,
     body TEXT NOT NULL,
     status TEXT NOT NULL,
     error TEXT,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS login_attempts (
     id TEXT PRIMARY KEY,
     identifier TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS rate_limits (
     id TEXT PRIMARY KEY,
     key TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS coupons (
     id TEXT PRIMARY KEY,
     code TEXT NOT NULL UNIQUE,
     kind TEXT NOT NULL DEFAULT 'percent',
     value INTEGER NOT NULL DEFAULT 0,
     min_subtotal INTEGER NOT NULL DEFAULT 0,
     max_uses INTEGER NOT NULL DEFAULT 0,
     used_count INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     expires_at TEXT,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS categories (
     id TEXT PRIMARY KEY,
     slug TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL,
     label TEXT NOT NULL DEFAULT '',
     image TEXT NOT NULL DEFAULT '',
     sort_order INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL,
     updated_at TEXT NOT NULL
   )`,
      `CREATE TABLE IF NOT EXISTS media (
     key TEXT PRIMARY KEY,
     content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
     cache_control TEXT NOT NULL DEFAULT 'public, max-age=31536000, immutable',
     data TEXT NOT NULL,
     created_at TEXT NOT NULL
   )`,
      `CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug)`,
      `CREATE INDEX IF NOT EXISTS idx_products_category ON products(category, active)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_number ON orders(order_number)`,
      `CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email)`,
      `CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`,
      `CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id)`,
      `CREATE INDEX IF NOT EXISTS idx_keys_product ON product_keys(product_id, used)`,
      `CREATE INDEX IF NOT EXISTS idx_support_status ON support_tickets(status, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_events_order ON payment_events(order_id)`,
      `CREATE INDEX IF NOT EXISTS idx_rate_limits_key ON rate_limits(key, created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_coupons_code ON coupons(code, active)`
    ];
    ready = null;
    ART_VERSION = "2";
  }
});

// worker/discord.ts
function discordStatus(env) {
  const bot = Boolean(env.DISCORD_BOT_TOKEN && env.DISCORD_CHANNEL_ID);
  if (bot) return { configured: true, via: "bot", channelId: true };
  if (isWebhookUrl(env.DISCORD_WEBHOOK_URL)) return { configured: true, via: "webhook", channelId: false };
  return { configured: false, via: null, channelId: false };
}
function discordConfigured(env) {
  return discordStatus(env);
}
function isWebhookUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && (parsed.hostname === "discord.com" || parsed.hostname === "discordapp.com" || parsed.hostname === "ptb.discord.com" || parsed.hostname === "canary.discord.com") && parsed.pathname.startsWith("/api/webhooks/");
  } catch {
    return false;
  }
}
function money(value) {
  return `\u09F3${Number(value || 0).toLocaleString("en-US")}`;
}
function trim(value, max = 1e3) {
  return value.length > max ? `${value.slice(0, max - 1)}\u2026` : value;
}
async function postDiscord(env, embed, username) {
  const status = discordStatus(env);
  if (!status.configured) return { ok: false, skipped: true, error: "Discord is not configured" };
  const payload = JSON.stringify({ username, embeds: [embed], allowed_mentions: { parse: [] } });
  const endpoint = status.via === "bot" ? `https://discord.com/api/v10/channels/${encodeURIComponent(String(env.DISCORD_CHANNEL_ID))}/messages` : String(env.DISCORD_WEBHOOK_URL);
  const headers = { "content-type": "application/json" };
  if (status.via === "bot") headers.authorization = `Bot ${env.DISCORD_BOT_TOKEN}`;
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: payload,
      signal: AbortSignal.timeout(8e3)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      const detail = text ? ` ${text.slice(0, 200)}` : "";
      return { ok: false, error: `Discord HTTP ${res.status}.${detail}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message || "Network error" };
  }
}
function itemsText(order2) {
  return trim(
    order2.items.map((item) => `${item.name} \xD7 ${item.qty} \u2014 ${money(item.lineTotal)}`).join("\n") || "\u2014"
  );
}
function gatewayLabel(gateway) {
  if (!gateway) return "\u2014";
  if (gateway === "bkash") return "bKash";
  if (gateway === "litecoin") return "Litecoin";
  return gateway.replace(/_/g, " ");
}
function orderFields(order2) {
  const fields = [
    { name: "Items", value: itemsText(order2), inline: false },
    { name: "Total", value: money(order2.total), inline: true },
    {
      name: "Payment",
      value: order2.paymentGateway ? order2.paymentGateway.replace(/_/g, " ") : order2.paymentStatus ?? "unpaid",
      inline: true
    }
  ];
  if (order2.customerDiscord) {
    fields.push({ name: "Discord user", value: trim(order2.customerDiscord, 200), inline: true });
  }
  if (order2.deliveredCount !== void 0) {
    fields.push({ name: "Items delivered", value: String(order2.deliveredCount), inline: true });
  }
  return fields;
}
async function notifyOrderPlaced(env, order2) {
  if (!discordStatus(env).configured) return { ok: false, skipped: true };
  const embed = {
    title: "\u{1F6D2} New order placed",
    description: `**${order2.orderNumber}** \u2014 ${order2.customerName}
${order2.customerEmail}`,
    color: 16096779,
    fields: orderFields(order2),
    footer: { text: env.APP_NAME || "BlackHole MarketPlace" },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  return postDiscord(env, embed, env.APP_NAME || "BlackHole MarketPlace");
}
async function notifyOrderPaid(env, order2) {
  if (!discordStatus(env).configured) return { ok: false, skipped: true };
  const embed = {
    title: "\u2705 Payment verified \u2014 order paid",
    description: `**${order2.orderNumber}** \u2014 ${order2.customerName}
${order2.customerEmail}`,
    color: 2278750,
    fields: orderFields(order2),
    footer: { text: env.APP_NAME || "BlackHole MarketPlace" },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  return postDiscord(env, embed, env.APP_NAME || "BlackHole MarketPlace");
}
async function notifyPaymentClaim(env, order2) {
  if (!discordStatus(env).configured) return { ok: false, skipped: true };
  const fields = [
    { name: "Method", value: gatewayLabel(order2.paymentGateway), inline: true },
    { name: "Amount", value: money(order2.total), inline: true },
    { name: "Reference submitted", value: trim(order2.reference || "\u2014", 200), inline: false },
    { name: "Items", value: itemsText(order2), inline: false }
  ];
  if (order2.customerDiscord) {
    fields.push({ name: "Discord user", value: trim(order2.customerDiscord, 200), inline: true });
  }
  const embed = {
    title: "\u{1F4B8} Payment to check",
    description: `**${order2.orderNumber}** \u2014 ${order2.customerName}
${order2.customerEmail}`,
    color: 16436245,
    fields,
    footer: { text: `${env.APP_NAME || "BlackHole MarketPlace"} \u2014 check the payment, then mark the order paid` },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  return postDiscord(env, embed, env.APP_NAME || "BlackHole MarketPlace");
}
async function notifyTest(env) {
  const status = discordStatus(env);
  if (!status.configured) {
    return {
      ok: false,
      error: "Discord is not configured. Set DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID, or DISCORD_WEBHOOK_URL."
    };
  }
  const embed = {
    title: "\u{1F514} Test alert from your store",
    description: "Discord alerts are connected. New orders, submitted payment references and verified payments will appear in this channel.",
    color: 3900150,
    footer: { text: env.APP_NAME || "BlackHole MarketPlace" },
    timestamp: (/* @__PURE__ */ new Date()).toISOString()
  };
  return postDiscord(env, embed, env.APP_NAME || "BlackHole MarketPlace");
}
async function safeNotify(fn) {
  try {
    const result = await fn();
    if (!result.ok && !result.skipped) console.warn("discord notify failed", result.error);
  } catch (err) {
    console.warn("discord notify failed", err);
  }
}
var init_discord = __esm({
  "worker/discord.ts"() {
    "use strict";
  }
});

// worker/orders.ts
async function findOrder(env, orderNumber2) {
  return env.DB.prepare("SELECT * FROM orders WHERE order_number = ?").bind(orderNumber2).first();
}
async function findOrderItems(env, orderId) {
  const res = await env.DB.prepare(
    `SELECT oi.*, p.image AS image, p.delivery AS delivery, p.delivery_note AS delivery_note
     FROM order_items oi LEFT JOIN products p ON p.id = oi.product_id
     WHERE oi.order_id = ? ORDER BY oi.rowid`
  ).bind(orderId).all();
  return res.results ?? [];
}
function publicOrder(order2, items, revealDelivery) {
  return {
    orderNumber: order2.order_number,
    customerName: order2.customer_name,
    customerEmail: order2.customer_email,
    subtotal: order2.subtotal,
    discount: order2.discount ?? 0,
    couponCode: order2.coupon_code ?? null,
    total: order2.total,
    currency: order2.currency,
    status: order2.status,
    paymentStatus: order2.payment_status,
    paymentGateway: order2.payment_gateway,
    paymentMethod: order2.payment_method,
    paymentRef: order2.payment_ref,
    paymentInvoiceId: order2.payment_invoice_id ?? null,
    litecoin: order2.payment_gateway === "litecoin" && order2.crypto_amount && order2.crypto_address ? {
      address: order2.crypto_address,
      amount: order2.crypto_amount,
      rate: Number(order2.crypto_rate ?? 0),
      expiresAt: order2.crypto_expires_at
    } : null,
    paidAt: order2.paid_at,
    createdAt: order2.created_at,
    updatedAt: order2.updated_at,
    items: items.map((item) => ({
      id: item.id,
      name: item.name,
      category: item.category,
      unitPrice: item.unit_price,
      qty: item.qty,
      lineTotal: item.line_total,
      image: item.image ?? null,
      deliveryNote: item.delivery_note ?? null,
      deliveredItem: revealDelivery ? item.delivered_item : null
    }))
  };
}
function confirmationTemplate(order2, items, origin) {
  const lines = items.map((i) => `  \u2022 ${i.name} \xD7 ${i.qty} \u2014 \u09F3${i.line_total.toLocaleString("en-US")}`);
  const paid = order2.payment_status === "paid";
  const deliveries = paid ? items.filter((i) => i.delivered_item).flatMap((i) => [
    "",
    `YOUR DELIVERY \u2014 ${i.name}`,
    ...String(i.delivered_item).split("\n").map((line, index) => `  ${i.qty > 1 ? `${index + 1}. ` : ""}${line}`)
  ]) : [];
  return [
    `Hello ${order2.customer_name},`,
    "",
    paid ? `Your payment for order ${order2.order_number} has been verified. Thank you for shopping with BlackHole MarketPlace.` : `We received your order ${order2.order_number}. Our team checks every bKash and Litecoin transfer by hand and will release it once your payment is verified.`,
    "",
    "ORDER SUMMARY",
    ...lines,
    "",
    `Total: \u09F3${order2.total.toLocaleString("en-US")} (BDT)`,
    `Status: ${order2.status.replace(/_/g, " ")}`,
    ...deliveries,
    "",
    paid ? "Your purchases stay available in your account dashboard." : "",
    `Track your order: ${origin}/track?order=${encodeURIComponent(order2.order_number)}&email=${encodeURIComponent(
      order2.customer_email
    )}`,
    `Your account: ${origin}/account`,
    "",
    "We never ask for your Microsoft or Discord password. If anyone does, it is not us.",
    "",
    "\u2014 BlackHole MarketPlace",
    "Your Digital Gaming Store."
  ].join("\n");
}
async function sendConfirmation(env, order2, items, origin) {
  const subject = `Order ${order2.order_number} \u2014 BlackHole MarketPlace`;
  const body = confirmationTemplate(order2, items, origin);
  if (!env.RESEND_API_KEY) {
    await env.DB.prepare(
      `INSERT INTO email_outbox (id, order_id, recipient, subject, body, status, created_at)
       VALUES (?, ?, ?, ?, ?, 'queued_no_provider', ?)`
    ).bind(randomId(), order2.id, order2.customer_email, subject, body, nowIso()).run();
    return;
  }
  let status = "sent";
  let error = null;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        "content-type": "application/json"
      },
      signal: AbortSignal.timeout(12e3),
      body: JSON.stringify({
        from: env.RESEND_FROM || "BlackHole MarketPlace <onboarding@resend.dev>",
        to: [order2.customer_email],
        subject,
        text: body
      })
    });
    if (!res.ok) {
      status = "failed";
      error = `Resend HTTP ${res.status}`;
    }
  } catch {
    status = "failed";
    error = "Network error";
  }
  await env.DB.prepare(
    `INSERT INTO email_outbox (id, order_id, recipient, subject, body, status, error, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(randomId(), order2.id, order2.customer_email, subject, body, status, error, nowIso()).run();
}
async function fulfilOrder(env, orderNumber2, input) {
  const order2 = await findOrder(env, orderNumber2);
  if (!order2) return { ok: false, reason: "Order not found" };
  if (order2.payment_status === "paid") {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'duplicate', 'ignored', ?, ?, ?)`
    ).bind(randomId(), order2.order_number, input.gateway, Math.round(input.amount), "already_paid", nowIso()).run();
    return { ok: true, alreadyPaid: true };
  }
  if (!Number.isFinite(input.amount) || input.amount + 0.5 < order2.total) {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'verify', 'amount_mismatch', ?, ?, ?)`
    ).bind(
      randomId(),
      order2.order_number,
      input.gateway,
      Math.round(Number(input.amount) || 0),
      JSON.stringify({ expected: order2.total, got: input.amount, payload: input.payload }).slice(0, 4e3),
      nowIso()
    ).run();
    return { ok: false, reason: "Amount mismatch" };
  }
  const claimStamp = nowIso();
  const claim = await env.DB.prepare(
    `UPDATE orders SET payment_status = 'paid', payment_gateway = ?, payment_ref = ?, paid_at = ?, updated_at = ?
     WHERE id = ? AND payment_status <> 'paid'`
  ).bind(input.gateway, input.reference, claimStamp, claimStamp, order2.id).run();
  if (!claim.meta?.changes) return { ok: true, alreadyPaid: true };
  const items = await findOrderItems(env, order2.id);
  const delivered = /* @__PURE__ */ new Map();
  let needsManual = false;
  for (const item of items) {
    const pool = await env.DB.prepare(
      "SELECT id FROM product_keys WHERE product_id = ? AND used = 0 ORDER BY rowid LIMIT ?"
    ).bind(item.product_id, item.qty + 10).all();
    const codes = [];
    for (const candidate of pool.results ?? []) {
      if (codes.length >= item.qty) break;
      const claimStamp2 = nowIso();
      const claim2 = await env.DB.prepare(
        "UPDATE product_keys SET used = 1, order_id = ?, used_at = ? WHERE id = ? AND used = 0"
      ).bind(order2.id, claimStamp2, candidate.id).run();
      if (!claim2.meta?.changes) continue;
      const row = await env.DB.prepare("SELECT secret FROM product_keys WHERE id = ?").bind(candidate.id).first();
      if (row?.secret) {
        codes.push(row.secret);
      } else {
        await env.DB.prepare("UPDATE product_keys SET used = 0, order_id = NULL, used_at = NULL WHERE id = ?").bind(candidate.id).run();
      }
    }
    if (codes.length) delivered.set(item.id, codes);
    if (codes.length < item.qty) needsManual = true;
  }
  const statements = [];
  for (const item of items) {
    const codes = delivered.get(item.id);
    if (codes && codes.length) {
      statements.push(
        env.DB.prepare("UPDATE order_items SET delivered_item = ? WHERE id = ?").bind(codes.join("\n"), item.id)
      );
    } else {
      const note = item.delivery_note || "Our team is preparing your delivery. You will receive it by email and on your order page shortly.";
      statements.push(env.DB.prepare("UPDATE order_items SET delivered_item = ? WHERE id = ?").bind(note, item.id));
    }
    statements.push(
      env.DB.prepare(
        `UPDATE products SET stock = CASE
           WHEN EXISTS (SELECT 1 FROM product_keys WHERE product_id = products.id)
             THEN (SELECT COUNT(*) FROM product_keys WHERE product_id = products.id AND used = 0)
           ELSE MAX(stock - ?, 0) END,
           updated_at = ?
         WHERE id = ?`
      ).bind(item.qty, nowIso(), item.product_id)
    );
  }
  const stamp = nowIso();
  statements.push(
    env.DB.prepare(`UPDATE orders SET status = ?, updated_at = ? WHERE id = ?`).bind(
      needsManual ? "processing" : "delivered",
      stamp,
      order2.id
    ),
    env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'verify', 'paid', ?, ?, ?)`
    ).bind(
      randomId(),
      order2.order_number,
      input.gateway,
      Math.round(input.amount),
      JSON.stringify(input.payload ?? {}).slice(0, 4e3),
      stamp
    )
  );
  await env.DB.batch(statements);
  const updated = await findOrder(env, orderNumber2);
  const updatedItems = await findOrderItems(env, order2.id);
  if (input.origin) await sendConfirmation(env, updated, updatedItems, input.origin);
  const deliveredCount = updatedItems.reduce((sum, item) => {
    const codes = delivered.get(item.id);
    return sum + (codes ? codes.length : 0);
  }, 0);
  await safeNotify(
    () => notifyOrderPaid(env, {
      orderNumber: updated.order_number,
      customerName: updated.customer_name,
      customerEmail: updated.customer_email,
      customerDiscord: updated.customer_discord,
      total: updated.total,
      paymentGateway: updated.payment_gateway,
      paymentStatus: updated.payment_status,
      status: updated.status,
      items: updatedItems.map((item) => ({ name: item.name, qty: item.qty, lineTotal: item.line_total })),
      deliveredCount
    })
  );
  return { ok: true, order: updated };
}
async function releaseCoupon(env, code) {
  await env.DB.prepare(
    `UPDATE coupons SET used_count = CASE WHEN used_count > 0 THEN used_count - 1 ELSE 0 END, updated_at = ?
     WHERE code = ?`
  ).bind(nowIso(), code).run();
}
function orderTimeline(order2) {
  const steps = [
    { key: "created", label: "Order placed", at: order2.created_at },
    { key: "payment", label: "Payment verified", at: order2.paid_at },
    { key: "delivery", label: "Digital delivery", at: order2.paid_at },
    { key: "complete", label: order2.status === "refunded" ? "Refunded" : "Completed", at: order2.updated_at }
  ];
  return steps;
}
var init_orders = __esm({
  "worker/orders.ts"() {
    "use strict";
    init_util();
    init_discord();
  }
});

// worker/payments.ts
function gatewayAvailability(env) {
  return {
    sslcommerz: Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),
    aamarpay: Boolean(env.AAMARPAY_STORE_ID && env.AAMARPAY_SIGNATURE_KEY),
    litecoin: Boolean(env.LTC_ADDRESS),
    manual: Boolean(env.BKASH_NUMBER || env.LTC_ADDRESS)
  };
}
function sslBase(env) {
  const sandbox = (env.SSLCOMMERZ_SANDBOX ?? "true") !== "false";
  return sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
}
function aamarBase(env) {
  const sandbox = (env.AAMARPAY_SANDBOX ?? "true") !== "false";
  return sandbox ? "https://sandbox.aamarpay.com" : "https://secure.aamarpay.com";
}
async function recordEvent(env, orderNumber2, gateway, eventType, status, amount, payload) {
  try {
    await env.DB.prepare(
      `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      randomId(),
      orderNumber2,
      gateway,
      eventType,
      status,
      amount === null ? null : Math.round(amount),
      JSON.stringify(payload).slice(0, 4e3),
      nowIso()
    ).run();
  } catch {
  }
}
async function initPayment(env, order2, gateway, origin) {
  const available = gatewayAvailability(env);
  if (!available[gateway]) {
    return {
      code: "gateway_not_configured",
      error: `${gateway === "sslcommerz" ? "SSLCommerz" : "aamarPay"} is not configured yet. Add the merchant credentials to the server environment, then retry.`
    };
  }
  if (gateway === "sslcommerz") {
    const body2 = new URLSearchParams({
      store_id: env.SSLCOMMERZ_STORE_ID,
      store_passwd: env.SSLCOMMERZ_STORE_PASSWORD,
      total_amount: order2.total.toFixed(2),
      currency: "BDT",
      tran_id: order2.order_number,
      success_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}`,
      fail_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}&failed=1`,
      cancel_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}&cancelled=1`,
      ipn_url: `${origin}/api/webhooks/sslcommerz`,
      cus_name: order2.customer_name,
      cus_email: order2.customer_email,
      cus_add1: "Dhaka",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      cus_phone: "01000000000",
      shipping_method: "NO",
      product_name: `BlackHole MarketPlace order ${order2.order_number}`,
      product_category: "digital goods",
      product_profile: "non-physical-goods",
      num_of_item: "1",
      value_a: order2.order_number
    });
    try {
      const res = await fetch(`${sslBase(env)}/gwprocess/v4/api.php`, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: body2,
        signal: AbortSignal.timeout(15e3)
      });
      const data = await res.json();
      await recordEvent(env, order2.order_number, gateway, "init", data.status ?? "unknown", order2.total, data);
      if (data.status === "SUCCESS" && data.GatewayPageURL) {
        return { redirectUrl: data.GatewayPageURL };
      }
      return { code: "gateway_rejected", error: data.failedreason || "The payment gateway rejected this request." };
    } catch {
      return { code: "gateway_unreachable", error: "Could not reach the payment gateway. Please try again." };
    }
  }
  const body = {
    store_id: env.AAMARPAY_STORE_ID,
    signature_key: env.AAMARPAY_SIGNATURE_KEY,
    tran_id: order2.order_number,
    amount: order2.total.toFixed(2),
    currency: "BDT",
    success_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}`,
    fail_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}&failed=1`,
    cancel_url: `${origin}/checkout/return?order=${encodeURIComponent(order2.order_number)}&cancelled=1`,
    cus_name: order2.customer_name,
    cus_email: order2.customer_email,
    cus_phone: "01000000000",
    cus_add1: "Dhaka",
    cus_city: "Dhaka",
    cus_country: "Bangladesh",
    desc: `BlackHole MarketPlace order ${order2.order_number}`,
    type: "json"
  };
  try {
    const res = await fetch(`${aamarBase(env)}/jsonpost.php`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15e3)
    });
    const data = await res.json();
    await recordEvent(env, order2.order_number, gateway, "init", String(data.result ?? "unknown"), order2.total, data);
    const nested = typeof data.result === "object" && data.result ? data.result : null;
    const url = data.payment_url || nested?.payment_url;
    const ok = String(data.result) === "true" || nested && nested.result === "true";
    if (ok && url) return { redirectUrl: url };
    return { code: "gateway_rejected", error: data.message || "The payment gateway rejected this request." };
  } catch {
    return { code: "gateway_unreachable", error: "Could not reach the payment gateway. Please try again." };
  }
}
async function verifySslcommerzByValId(env, valId) {
  if (!env.SSLCOMMERZ_STORE_ID || !env.SSLCOMMERZ_STORE_PASSWORD) {
    return { ok: false, reason: "SSLCommerz is not configured" };
  }
  const url = new URL(`${sslBase(env)}/validator/api/validationserverAPI.php`);
  url.searchParams.set("val_id", valId);
  url.searchParams.set("store_id", env.SSLCOMMERZ_STORE_ID);
  url.searchParams.set("store_passwd", env.SSLCOMMERZ_STORE_PASSWORD);
  url.searchParams.set("format", "json");
  url.searchParams.set("v", "1");
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12e3) });
    const data = await res.json();
    const ok = (data.status === "VALID" || data.status === "VALIDATED") && data.currency === "BDT";
    return {
      ok,
      amount: Number(data.amount),
      reference: data.bank_tran_id || data.tran_id || valId,
      reason: ok ? void 0 : data.status || "not validated",
      payload: data
    };
  } catch {
    return { ok: false, reason: "Validator unreachable" };
  }
}
async function verifyAamarpay(env, tranId) {
  if (!env.AAMARPAY_STORE_ID || !env.AAMARPAY_SIGNATURE_KEY) {
    return { ok: false, reason: "aamarPay is not configured" };
  }
  const url = new URL(`${aamarBase(env)}/api/v1/trxcheck/request.php`);
  url.searchParams.set("request_id", tranId);
  url.searchParams.set("store_id", env.AAMARPAY_STORE_ID);
  url.searchParams.set("signature_key", env.AAMARPAY_SIGNATURE_KEY);
  url.searchParams.set("type", "json");
  try {
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(12e3) });
    const data = await res.json();
    const row = (Array.isArray(data) ? data[0] : data) || {};
    const payStatus = String(row.pay_status ?? row.status ?? "");
    const ok = payStatus === "Successful" && String(row.currency ?? "BDT") === "BDT";
    return {
      ok,
      amount: Number(row.amount ?? 0),
      reference: String(row.pg_txnid ?? row.mmer_txnid ?? tranId),
      reason: ok ? void 0 : payStatus || "not successful",
      payload: data
    };
  } catch {
    return { ok: false, reason: "Verification service unreachable" };
  }
}
var init_payments = __esm({
  "worker/payments.ts"() {
    "use strict";
    init_util();
  }
});

// worker/litecoin.ts
function usdPerDollar(env) {
  const fixed = Number(env.USD_BDT_RATE ?? "");
  return Number.isFinite(fixed) && fixed > 0 ? fixed : USD_BDT_FALLBACK;
}
function usdtPerBdt(env) {
  const rate = Number(env.USDT_BDT_RATE ?? "");
  return Number.isFinite(rate) && rate > 0 ? rate : 130;
}
async function getLtcUsdRate(env) {
  const fixed = Number(env.LTC_USD_RATE);
  if (Number.isFinite(fixed) && fixed > 0) return fixed;
  const cached = await env.DB.prepare(`SELECT value FROM settings WHERE key = 'ltc_usd_rate'`).first();
  if (cached) {
    try {
      const parsed = JSON.parse(cached.value);
      if (parsed.usd && parsed.at && Date.now() - parsed.at < RATE_CACHE_MS) return Number(parsed.usd);
    } catch {
    }
  }
  const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=litecoin&vs_currencies=usd", {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(8e3)
  });
  if (!res.ok) throw new Error("Litecoin exchange rate is unavailable right now.");
  const data = await res.json();
  const usd = Number(data.litecoin?.usd);
  if (!Number.isFinite(usd) || usd <= 0) throw new Error("Litecoin exchange rate is unavailable right now.");
  await env.DB.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('ltc_usd_rate', ?)`).bind(JSON.stringify({ usd, at: Date.now() })).run();
  return usd;
}
async function getLtcRate(env) {
  return await getLtcUsdRate(env) * usdPerDollar(env);
}
async function createLitecoinQuote(env, order2) {
  if (!env.LTC_ADDRESS) {
    return {
      code: "gateway_not_configured",
      error: "Litecoin is not configured yet. Add a Litecoin wallet address (LTC_ADDRESS) to the server environment, then retry."
    };
  }
  const usdtRate2 = usdtPerBdt(env);
  const usdt = Math.round(order2.total / usdtRate2 * 100) / 100;
  if (order2.payment_gateway === "litecoin" && order2.crypto_amount && order2.crypto_address && order2.crypto_expires_at && new Date(order2.crypto_expires_at).getTime() > Date.now()) {
    return {
      quote: {
        address: order2.crypto_address,
        amount: order2.crypto_amount,
        amountLtc: Number(order2.crypto_amount),
        rate: Number(order2.crypto_rate ?? 0),
        expiresAt: order2.crypto_expires_at,
        usdt,
        usdtRate: usdtRate2
      }
    };
  }
  let rate;
  try {
    rate = await getLtcRate(env);
  } catch (err) {
    return { code: "rate_unavailable", error: err.message };
  }
  const base = order2.total / rate;
  const amountLtc = Math.ceil(base * 1e8) / 1e8;
  if (amountLtc <= 0) return { code: "invalid_amount", error: "Order total is too small for a Litecoin payment." };
  const expiresAt = new Date(Date.now() + 60 * 60 * 1e3).toISOString();
  const amount = amountLtc.toFixed(8);
  await env.DB.prepare(
    `UPDATE orders SET payment_gateway = 'litecoin', crypto_amount = ?, crypto_rate = ?, crypto_address = ?,
       crypto_expires_at = ?, updated_at = ?
     WHERE id = ? AND payment_status = 'unpaid'`
  ).bind(amount, String(rate), env.LTC_ADDRESS, expiresAt, nowIso(), order2.id).run();
  return {
    quote: {
      address: env.LTC_ADDRESS,
      amount,
      amountLtc,
      rate,
      expiresAt,
      usdt,
      usdtRate: usdtRate2
    }
  };
}
function outputAddress(out) {
  return out.scriptpubkey_address ?? out.scriptPubKey?.address;
}
async function findLitecoinPayment(env, address, expectedLtc, sinceMs, exclude) {
  const explorer = (env.LTC_EXPLORER_API || EXPLORER_FALLBACK).replace(/\/+$/, "");
  let txs;
  try {
    const res = await fetch(`${explorer}/address/${address}/txs`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8e3)
    });
    if (!res.ok) return { ok: false, reason: "The Litecoin explorer is unavailable right now. We keep trying." };
    txs = await res.json();
  } catch {
    return { ok: false, reason: "Could not reach the Litecoin explorer. We keep trying." };
  }
  const required = Math.max(0, Number(env.LTC_CONFIRMATIONS ?? "1") || 0);
  let tip = 0;
  try {
    const tipRes = await fetch(`${explorer}/blocks/tip/height`, {
      headers: { accept: "text/plain" },
      signal: AbortSignal.timeout(8e3)
    });
    tip = Number(await tipRes.text());
  } catch {
    tip = 0;
  }
  const earliest = sinceMs - 6 * 60 * 60 * 1e3;
  let best = null;
  for (const tx of txs ?? []) {
    const received = (tx.vout ?? []).filter((out) => outputAddress(out) === address).reduce((sum, out) => sum + Number(out.value ?? 0), 0);
    if (received <= 0) continue;
    if (received < Math.round(expectedLtc * 1e8) * 0.99) continue;
    if (!tx.txid || !tx.status?.confirmed) continue;
    if (exclude?.has(tx.txid)) continue;
    if (tx.status.block_time && tx.status.block_time * 1e3 < earliest) continue;
    const confirmations = tip && tx.status.block_height ? Math.max(1, tip - tx.status.block_height + 1) : 1;
    if (confirmations < required) continue;
    if (!best || (tx.status.block_time ?? 0) < (best.tx.status?.block_time ?? 0)) {
      best = { tx, received, confirmations };
    }
  }
  if (!best) {
    return { ok: false, reason: "No confirmed Litecoin transfer for this order yet. This page checks again every 20 seconds." };
  }
  return {
    ok: true,
    txid: best.tx.txid,
    received: best.received,
    confirmations: best.confirmations,
    payload: best.tx
  };
}
async function lookupLitecoinTx(env, txid, address, expectedLtc) {
  if (!/^[0-9a-fA-F]{64}$/.test(txid)) {
    return { ok: false, reason: "That does not look like a Litecoin transaction ID (64 hex characters)." };
  }
  const explorer = (env.LTC_EXPLORER_API || EXPLORER_FALLBACK).replace(/\/+$/, "");
  let tx;
  try {
    const res = await fetch(`${explorer}/tx/${txid}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(8e3)
    });
    if (res.status === 404) {
      return { ok: false, reason: "That transaction is not on the Litecoin network yet. Give it a minute and retry." };
    }
    if (!res.ok) return { ok: false, reason: "The Litecoin explorer is unavailable right now. Try again shortly." };
    tx = await res.json();
  } catch {
    return { ok: false, reason: "Could not reach the Litecoin explorer. Try again shortly." };
  }
  const received = (tx.vout ?? []).filter((out) => outputAddress(out) === address).reduce((sum, out) => sum + Number(out.value ?? 0), 0);
  const expectedSats = Math.round(expectedLtc * 1e8);
  if (received <= 0) {
    return { ok: false, reason: "That transaction has no output to our Litecoin address." };
  }
  if (received < expectedSats * 0.99) {
    return {
      ok: false,
      received,
      reason: `Underpaid: the transaction sends ${(received / 1e8).toFixed(8)} LTC but this order needs ${expectedLtc.toFixed(
        8
      )} LTC. Contact support with the transaction ID.`
    };
  }
  let confirmations = 0;
  if (tx.status?.confirmed && tx.status.block_height) {
    try {
      const tipRes = await fetch(`${explorer}/blocks/tip/height`, {
        headers: { accept: "text/plain" },
        signal: AbortSignal.timeout(8e3)
      });
      const tip = Number(await tipRes.text());
      if (Number.isFinite(tip)) confirmations = Math.max(1, tip - tx.status.block_height + 1);
    } catch {
      confirmations = 1;
    }
  }
  const required = Math.max(0, Number(env.LTC_CONFIRMATIONS ?? "1") || 0);
  if (!tx.status?.confirmed || confirmations < required) {
    return {
      ok: false,
      received,
      confirmations,
      reason: `Payment seen on-chain with ${confirmations} confirmation${confirmations === 1 ? "" : "s"}. Waiting for ${required}. This usually takes a couple of minutes.`,
      payload: tx
    };
  }
  return { ok: true, received, confirmations, reference: txid, payload: tx };
}
var EXPLORER_FALLBACK, RATE_CACHE_MS, USD_BDT_FALLBACK;
var init_litecoin = __esm({
  "worker/litecoin.ts"() {
    "use strict";
    init_util();
    EXPLORER_FALLBACK = "https://litecoinspace.org/api";
    RATE_CACHE_MS = 5 * 60 * 1e3;
    USD_BDT_FALLBACK = 134;
  }
});

// worker/rate-limit.ts
function clientIp(c) {
  const direct = c.req.header("cf-connecting-ip");
  if (direct) return direct.trim();
  const forwarded = c.req.header("x-forwarded-for");
  const first = forwarded?.split(",")[0];
  if (first) return first.trim();
  return "unknown";
}
async function hitRateLimit(env, key, limit, windowMs) {
  const now = Date.now();
  const since = new Date(now - windowMs).toISOString();
  const cutoff = new Date(now - 24 * 60 * 60 * 1e3).toISOString();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO rate_limits (id, key, created_at) VALUES (?, ?, ?)").bind(
      randomId(),
      key,
      new Date(now).toISOString()
    ),
    // Keep the table small; nothing older than a day can affect a window.
    env.DB.prepare("DELETE FROM rate_limits WHERE created_at < ?").bind(cutoff)
  ]);
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM rate_limits WHERE key = ? AND created_at > ?").bind(key, since).first();
  const count = row?.n ?? 0;
  return { limited: count > limit, count, limit };
}
var init_rate_limit = __esm({
  "worker/rate-limit.ts"() {
    "use strict";
    init_util();
  }
});

// worker/routes/admin.ts
function slugify(value) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);
}
function clientKey(c) {
  return c.req.header("cf-connecting-ip") || c.req.header("x-forwarded-for") || "local";
}
function sameSecret(expected, given) {
  if (expected.length !== given.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
async function addStockItems(env, productId, raw2) {
  const list = Array.isArray(raw2) ? raw2 : String(raw2 ?? "").split("\n");
  const items = list.map((item) => cleanText(item, 2e3)).map((item) => item.trim()).filter(Boolean).slice(0, 500);
  if (!items.length) return 0;
  const stamp = nowIso();
  await env.DB.batch(
    items.map(
      (secret) => env.DB.prepare("INSERT INTO product_keys (id, product_id, secret, used, created_at) VALUES (?, ?, ?, 0, ?)").bind(
        randomId(),
        productId,
        secret,
        stamp
      )
    )
  );
  await syncProductStock(env, productId);
  return items.length;
}
async function syncProductStock(env, productId) {
  await env.DB.prepare(
    `UPDATE products SET stock = CASE
       WHEN EXISTS (SELECT 1 FROM product_keys WHERE product_id = products.id)
         THEN (SELECT COUNT(*) FROM product_keys WHERE product_id = products.id AND used = 0)
       ELSE stock END,
       updated_at = ?
     WHERE id = ?`
  ).bind(nowIso(), productId).run();
}
var adminRoutes, CATEGORIES, DELIVERY_TYPES, ORDER_STATUSES, CATEGORY_SLUG_RE, COUPON_KINDS;
var init_admin = __esm({
  "worker/routes/admin.ts"() {
    "use strict";
    init_dist();
    init_auth();
    init_orders();
    init_payments();
    init_litecoin();
    init_util();
    init_rate_limit();
    init_discord();
    adminRoutes = new Hono3();
    CATEGORIES = ["accounts", "capes", "discord"];
    DELIVERY_TYPES = ["instant", "manual", "key"];
    ORDER_STATUSES = ["pending_payment", "processing", "delivered", "cancelled", "refunded"];
    adminRoutes.get("/setup-status", async (c) => {
      const count = await adminCount(c.env);
      return c.json({ needsSetup: count === 0, requiresToken: Boolean(c.env.ADMIN_SETUP_TOKEN) });
    });
    adminRoutes.post("/setup", async (c) => {
      const limiter = await hitRateLimit(c.env, `admin-setup:${clientIp(c)}`, 10, 10 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many setup attempts. Try again in a few minutes." }, 429);
      }
      const count = await adminCount(c.env);
      if (count > 0) return c.json({ error: "An administrator account already exists." }, 403);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      if (c.env.ADMIN_SETUP_TOKEN) {
        if (!sameSecret(c.env.ADMIN_SETUP_TOKEN, String(body.token ?? ""))) {
          return c.json({ error: "Setup token is incorrect." }, 403);
        }
      } else if (c.req.header("cf-connecting-ip") || c.req.header("x-forwarded-for")) {
        return c.json(
          {
            error: "Admin setup is locked. Set ADMIN_SETUP_TOKEN (or ADMIN_EMAIL and ADMIN_PASSWORD) in the server environment, then reload."
          },
          403
        );
      }
      const email = normalizeEmail(cleanText(body.email, 160));
      const password = String(body.password ?? "");
      if (!isValidEmail(email)) return c.json({ error: "Enter a valid email address." }, 400);
      if (password.length < 10) return c.json({ error: "Use a password of at least 10 characters." }, 400);
      const id = randomId();
      const hash = await hashPassword(password);
      await c.env.DB.prepare("INSERT INTO admins (id, email, password_hash, created_at) VALUES (?, ?, ?, ?)").bind(id, email, hash, nowIso()).run();
      await createSession(c, id);
      return c.json({ ok: true, admin: { id, email } });
    });
    adminRoutes.post("/login", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const email = normalizeEmail(cleanText(body.email, 160));
      const password = String(body.password ?? "");
      const identifier = `${clientKey(c)}:${email}`;
      if (!await throttleLogin(c.env, identifier)) {
        return c.json({ error: "Too many attempts. Try again in 15 minutes." }, 429);
      }
      const admin = await c.env.DB.prepare("SELECT * FROM admins WHERE email = ?").bind(email).first();
      const valid = admin ? await verifyPassword(password, admin.password_hash) : false;
      if (!admin || !valid) {
        await recordLoginAttempt(c.env, identifier);
        return c.json({ error: "Invalid email or password." }, 401);
      }
      await clearLoginAttempts(c.env, identifier);
      await createSession(c, admin.id);
      return c.json({ ok: true, admin: { id: admin.id, email: admin.email } });
    });
    adminRoutes.post("/logout", (c) => {
      clearSession(c);
      return c.json({ ok: true });
    });
    adminRoutes.get("/me", async (c) => {
      const admin = await currentAdmin(c);
      return c.json({ admin: admin ? { id: admin.id, email: admin.email } : null });
    });
    adminRoutes.use("/*", requireAdmin);
    adminRoutes.get("/overview", async (c) => {
      const db = c.env.DB;
      const [all, paid, pending, tickets] = await Promise.all([
        db.prepare("SELECT COUNT(*) AS n FROM orders").first(),
        db.prepare(`SELECT COUNT(*) AS n, COALESCE(SUM(total), 0) AS revenue FROM orders WHERE payment_status = 'paid'`).first(),
        db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'unpaid'`).first(),
        db.prepare(`SELECT COUNT(*) AS n FROM support_tickets WHERE status = 'open'`).first()
      ]);
      const since = new Date(Date.now() - 13 * 864e5).toISOString();
      const daily = await db.prepare(
        `SELECT substr(paid_at, 1, 10) AS day, COUNT(*) AS orders, COALESCE(SUM(total), 0) AS revenue
       FROM orders WHERE payment_status = 'paid' AND paid_at >= ?
       GROUP BY day ORDER BY day ASC`
      ).bind(since).all();
      const top = await db.prepare(
        `SELECT oi.name AS name, SUM(oi.qty) AS qty, SUM(oi.line_total) AS revenue
       FROM order_items oi JOIN orders o ON o.id = oi.order_id
       WHERE o.payment_status = 'paid'
       GROUP BY oi.name ORDER BY revenue DESC LIMIT 6`
      ).all();
      const recent = await db.prepare("SELECT order_number, customer_name, total, status, payment_status, created_at FROM orders ORDER BY created_at DESC LIMIT 8").all();
      const lowStock = await db.prepare("SELECT id, name, stock FROM products WHERE active = 1 AND stock <= 3 ORDER BY stock ASC LIMIT 6").all();
      return c.json({
        orders: { total: all?.n ?? 0, paid: paid?.n ?? 0, pending: pending?.n ?? 0 },
        revenue: paid?.revenue ?? 0,
        openTickets: tickets?.n ?? 0,
        daily: daily.results ?? [],
        topProducts: top.results ?? [],
        recentOrders: recent.results ?? [],
        lowStock: lowStock.results ?? [],
        gateways: gatewayAvailability(c.env)
      });
    });
    adminRoutes.get("/products", async (c) => {
      const rows = await c.env.DB.prepare(
        `SELECT p.*,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS available_items,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 1) AS sold_items
     FROM products p ORDER BY p.sort_order ASC, p.created_at ASC`
      ).all();
      const products = (rows.results ?? []).map((row) => ({
        ...row,
        features: safeJsonParse(String(row.features ?? "[]"), []),
        active: Number(row.active) === 1,
        featured: Number(row.featured) === 1,
        available_items: Number(row.available_items ?? 0),
        sold_items: Number(row.sold_items ?? 0)
      }));
      return c.json({ products });
    });
    adminRoutes.post("/products", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const name2 = cleanText(body.name, 120);
      const category = cleanText(body.category, 20);
      const price = toInt(body.price, 0);
      if (name2.length < 2) return c.json({ error: "Product name is required." }, 400);
      if (!CATEGORIES.includes(category)) return c.json({ error: "Choose a valid category." }, 400);
      if (price < 1) return c.json({ error: "Price must be at least \u09F31." }, 400);
      let slug = slugify(cleanText(body.slug, 60) || name2);
      const clash = await c.env.DB.prepare("SELECT id FROM products WHERE slug = ?").bind(slug).first();
      if (clash) slug = `${slug}-${Math.floor(Math.random() * 9e3 + 1e3)}`;
      const features = Array.isArray(body.features) ? body.features.map((f) => cleanText(f, 160)).slice(0, 8) : [];
      const delivery = DELIVERY_TYPES.includes(String(body.delivery)) ? String(body.delivery) : "manual";
      const id = randomId(10);
      const stamp = nowIso();
      await c.env.DB.prepare(
        `INSERT INTO products (id, slug, name, category, price, description, features, image, stock, active, featured,
       delivery, delivery_note, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(
        id,
        slug,
        name2,
        category,
        price,
        cleanText(body.description, 2e3),
        JSON.stringify(features),
        cleanText(body.image, 500) || "/images/placeholder.svg",
        Math.max(0, toInt(body.stock, 0)),
        body.active === false ? 0 : 1,
        body.featured ? 1 : 0,
        delivery,
        cleanText(body.deliveryNote, 500),
        toInt(body.sortOrder, 50),
        stamp,
        stamp
      ).run();
      return c.json({ ok: true, id, slug });
    });
    adminRoutes.patch("/products/:id", async (c) => {
      const id = c.req.param("id");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const existing = await c.env.DB.prepare("SELECT * FROM products WHERE id = ?").bind(id).first();
      if (!existing) return c.json({ error: "Product not found." }, 404);
      const sets = [];
      const values = [];
      const set = (column, value) => {
        sets.push(`${column} = ?`);
        values.push(value);
      };
      if (body.name !== void 0) {
        const name2 = cleanText(body.name, 120);
        if (name2.length < 2) return c.json({ error: "Product name is required." }, 400);
        set("name", name2);
      }
      if (body.category !== void 0) {
        if (!CATEGORIES.includes(String(body.category))) return c.json({ error: "Invalid category." }, 400);
        set("category", String(body.category));
      }
      if (body.price !== void 0) {
        const price = toInt(body.price, 0);
        if (price < 1) return c.json({ error: "Price must be at least \u09F31." }, 400);
        set("price", price);
      }
      if (body.stock !== void 0) set("stock", Math.max(0, toInt(body.stock, 0)));
      if (body.description !== void 0) set("description", cleanText(body.description, 2e3));
      if (body.deliveryNote !== void 0) set("delivery_note", cleanText(body.deliveryNote, 500));
      if (body.image !== void 0) set("image", cleanText(body.image, 500));
      if (body.features !== void 0) {
        const features = Array.isArray(body.features) ? body.features.map((f) => cleanText(f, 160)).filter(Boolean).slice(0, 8) : [];
        set("features", JSON.stringify(features));
      }
      if (body.active !== void 0) set("active", body.active ? 1 : 0);
      if (body.featured !== void 0) set("featured", body.featured ? 1 : 0);
      if (body.delivery !== void 0) {
        if (!DELIVERY_TYPES.includes(String(body.delivery))) return c.json({ error: "Invalid delivery type." }, 400);
        set("delivery", String(body.delivery));
      }
      if (body.sortOrder !== void 0) set("sort_order", toInt(body.sortOrder, 50));
      if (!sets.length) return c.json({ error: "Nothing to update." }, 400);
      set("updated_at", nowIso());
      values.push(id);
      await c.env.DB.prepare(`UPDATE products SET ${sets.join(", ")} WHERE id = ?`).bind(...values).run();
      return c.json({ ok: true });
    });
    adminRoutes.delete("/products/:id", async (c) => {
      const id = c.req.param("id");
      const product = await c.env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first();
      if (!product) return c.json({ error: "Product not found." }, 404);
      await c.env.DB.batch([
        c.env.DB.prepare("DELETE FROM product_keys WHERE product_id = ?").bind(id),
        c.env.DB.prepare("DELETE FROM products WHERE id = ?").bind(id)
      ]);
      return c.json({ ok: true, mode: "deleted" });
    });
    adminRoutes.post("/products/:id/keys", async (c) => {
      const id = c.req.param("id");
      const product = await c.env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first();
      if (!product) return c.json({ error: "Product not found." }, 404);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const raw2 = Array.isArray(body.keys) ? body.keys : String(body.keys ?? "").split("\n");
      const keys = raw2.map((k) => cleanText(k, 300)).filter(Boolean).slice(0, 200);
      if (!keys.length) return c.json({ error: "Paste at least one delivery key." }, 400);
      const stamp = nowIso();
      const statements = keys.map(
        (secret) => c.env.DB.prepare(
          `INSERT INTO product_keys (id, product_id, secret, used, created_at) VALUES (?, ?, ?, 0, ?)`
        ).bind(randomId(), id, secret, stamp)
      );
      await c.env.DB.batch(statements);
      await syncProductStock(c.env, id);
      return c.json({ ok: true, added: keys.length });
    });
    adminRoutes.get("/products/:id/keys", async (c) => {
      const id = c.req.param("id");
      const available = await c.env.DB.prepare(
        "SELECT COUNT(*) AS n FROM product_keys WHERE product_id = ? AND used = 0"
      ).bind(id).first();
      const used = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM product_keys WHERE product_id = ? AND used = 1").bind(id).first();
      return c.json({ available: available?.n ?? 0, used: used?.n ?? 0 });
    });
    adminRoutes.get("/inventory", async (c) => {
      const db = c.env.DB;
      const [products, totals, recent] = await Promise.all([
        db.prepare(
          `SELECT p.id, p.name, p.slug, p.category, p.price, p.stock, p.active, p.delivery,
           (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS available_items,
           (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id) AS key_count,
           (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi JOIN orders o ON o.id = oi.order_id
             WHERE oi.product_id = p.id AND o.payment_status = 'paid') AS sold_items
         FROM products p ORDER BY p.sort_order ASC, p.name ASC`
        ).all(),
        db.prepare(
          "SELECT COUNT(*) AS products FROM products"
        ).first(),
        db.prepare(
          `SELECT k.id AS item_id, k.secret, k.used, k.used_at, k.created_at, p.name AS product_name,
           o.order_number, o.customer_email, o.paid_at
         FROM product_keys k
         JOIN products p ON p.id = k.product_id
         LEFT JOIN orders o ON o.id = k.order_id
         ORDER BY k.used DESC, COALESCE(k.used_at, k.created_at) DESC LIMIT 20`
        ).all()
      ]);
      const list = (products.results ?? []).map((row) => {
        const managed = Number(row.key_count ?? 0) > 0;
        const available = managed ? Number(row.available_items ?? 0) : Number(row.stock ?? 0);
        const sold = Number(row.sold_items ?? 0);
        return {
          ...row,
          available,
          sold,
          stock: available,
          active: Number(row.active) === 1,
          low: available > 0 && available <= 3,
          outOfStock: available <= 0
        };
      });
      return c.json({
        summary: {
          products: totals?.products ?? list.length,
          available: list.reduce((sum, item) => sum + item.available, 0),
          sold: list.reduce((sum, item) => sum + item.sold, 0),
          lowStock: list.filter((p) => p.low).length,
          outOfStock: list.filter((p) => p.outOfStock).length
        },
        products: list,
        recent: recent.results ?? []
      });
    });
    adminRoutes.get("/products/:id/stock", async (c) => {
      const id = c.req.param("id");
      const product = await c.env.DB.prepare("SELECT id, name, stock FROM products WHERE id = ?").bind(id).first();
      if (!product) return c.json({ error: "Product not found." }, 404);
      const rows = await c.env.DB.prepare(
        `SELECT k.id, k.secret, k.used, k.used_at, k.created_at, o.order_number, o.customer_email
     FROM product_keys k LEFT JOIN orders o ON o.id = k.order_id
     WHERE k.product_id = ? ORDER BY k.used ASC, k.rowid DESC`
      ).bind(id).all();
      const items = rows.results ?? [];
      return c.json({
        product,
        available: items.filter((item) => Number(item.used) === 0).length,
        sold: items.filter((item) => Number(item.used) === 1).length,
        items
      });
    });
    adminRoutes.post("/products/:id/stock", async (c) => {
      const id = c.req.param("id");
      const product = await c.env.DB.prepare("SELECT id FROM products WHERE id = ?").bind(id).first();
      if (!product) return c.json({ error: "Product not found." }, 404);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const quantity = Math.min(500, Math.max(0, toInt(body.quantity, 0)));
      const raw2 = body.items ?? body.keys;
      let added = await addStockItems(c.env, id, raw2);
      if (!added && quantity > 0) {
        const placeholders = Array.from({ length: quantity }, (_, i) => `${i + 1}`);
        added = await addStockItems(c.env, id, placeholders);
      }
      if (!added) return c.json({ error: "Paste at least one stock item, or choose a quantity." }, 400);
      return c.json({ ok: true, added });
    });
    adminRoutes.patch("/stock/:itemId", async (c) => {
      const itemId = c.req.param("itemId");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const secret = cleanText(body.secret, 2e3).trim();
      if (!secret) return c.json({ error: "Stock details cannot be empty." }, 400);
      const item = await c.env.DB.prepare("SELECT id, product_id, used FROM product_keys WHERE id = ?").bind(itemId).first();
      if (!item) return c.json({ error: "Stock item not found." }, 404);
      if (Number(item.used) === 1) {
        return c.json({ error: "A sold item cannot be edited. Add a new item instead." }, 409);
      }
      await c.env.DB.prepare("UPDATE product_keys SET secret = ? WHERE id = ?").bind(secret, itemId).run();
      return c.json({ ok: true });
    });
    adminRoutes.delete("/stock/:itemId", async (c) => {
      const itemId = c.req.param("itemId");
      const item = await c.env.DB.prepare("SELECT id, product_id, used FROM product_keys WHERE id = ?").bind(itemId).first();
      if (!item) return c.json({ error: "Stock item not found." }, 404);
      if (Number(item.used) === 1) {
        return c.json({ error: "A sold item cannot be removed. It belongs to a customer order." }, 409);
      }
      await c.env.DB.prepare("DELETE FROM product_keys WHERE id = ? AND used = 0").bind(itemId).run();
      await syncProductStock(c.env, item.product_id);
      return c.json({ ok: true });
    });
    CATEGORY_SLUG_RE = /^[a-z0-9][a-z0-9-]{0,49}$/;
    adminRoutes.get("/categories", async (c) => {
      const rows = await c.env.DB.prepare("SELECT id, slug, name, label, image, sort_order, active, created_at FROM categories ORDER BY sort_order ASC, name ASC").all();
      return c.json({
        categories: (rows.results ?? []).map((row) => ({
          ...row,
          active: Number(row.active) === 1
        }))
      });
    });
    adminRoutes.post("/categories", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const name2 = cleanText(body.name, 60);
      const slug = cleanText(body.slug, 50) || slugify(name2);
      if (name2.length < 2) return c.json({ error: "Category name is required." }, 400);
      if (!CATEGORY_SLUG_RE.test(slug)) {
        return c.json({ error: "Category slug may only use lowercase letters, numbers and hyphens." }, 400);
      }
      const label = cleanText(body.label, 80) || name2;
      const image = cleanText(body.image, 500) || "";
      const sortOrder = toInt(body.sortOrder, 0);
      const clash = await c.env.DB.prepare("SELECT id FROM categories WHERE slug = ?").bind(slug).first();
      if (clash) {
        return c.json({ error: "That category slug is already in use. Pick another, or reuse the existing category." }, 409);
      }
      const id = `cat-${slug}`;
      const stamp = nowIso();
      await c.env.DB.prepare(
        `INSERT INTO categories (id, slug, name, label, image, sort_order, active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
      ).bind(id, slug, name2, label, image, sortOrder, stamp, stamp).run();
      return c.json({ ok: true, id, slug });
    });
    adminRoutes.patch("/categories/:id", async (c) => {
      const id = c.req.param("id");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const existing = await c.env.DB.prepare("SELECT * FROM categories WHERE id = ?").bind(id).first();
      if (!existing) return c.json({ error: "Category not found." }, 404);
      const sets = [];
      const values = [];
      const set = (column, value) => {
        sets.push(`${column} = ?`);
        values.push(value);
      };
      if (body.name !== void 0) {
        const name2 = cleanText(body.name, 60);
        if (name2.length < 2) return c.json({ error: "Category name is required." }, 400);
        set("name", name2);
      }
      if (body.label !== void 0) set("label", cleanText(body.label, 80) || String(existing.label ?? name));
      if (body.image !== void 0) set("image", cleanText(String(body.image), 500));
      if (body.sortOrder !== void 0) set("sort_order", toInt(body.sortOrder, 0));
      if (body.active !== void 0) set("active", body.active ? 1 : 0);
      if (body.slug !== void 0) {
        const slug = cleanText(String(body.slug), 50);
        if (!CATEGORY_SLUG_RE.test(slug)) {
          return c.json({ error: "Category slug may only use lowercase letters, numbers and hyphens." }, 400);
        }
        const clash = await c.env.DB.prepare("SELECT id FROM categories WHERE slug = ? AND id != ?").bind(slug, id).first();
        if (clash) {
          return c.json({ error: "That category slug is already in use." }, 409);
        }
        set("slug", slug);
      }
      if (!sets.length) return c.json({ error: "Nothing to update." }, 400);
      set("updated_at", nowIso());
      values.push(id);
      await c.env.DB.prepare(`UPDATE categories SET ${sets.join(", ")} WHERE id = ?`).bind(...values).run();
      return c.json({ ok: true });
    });
    adminRoutes.delete("/categories/:id", async (c) => {
      const id = c.req.param("id");
      const used = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM products WHERE category = (SELECT slug FROM categories WHERE id = ?)").bind(id).first();
      if (used && used.n > 0) {
        return c.json({ error: "Cannot delete a category that still has products. Hide it instead, or move its products first." }, 409);
      }
      await c.env.DB.prepare("DELETE FROM categories WHERE id = ?").bind(id).run();
      return c.json({ ok: true, mode: "deleted" });
    });
    COUPON_KINDS = ["percent", "fixed"];
    adminRoutes.get("/coupons", async (c) => {
      const rows = await c.env.DB.prepare("SELECT * FROM coupons ORDER BY created_at DESC").all();
      return c.json({
        coupons: (rows.results ?? []).map((row) => ({ ...row, active: Number(row.active) === 1 }))
      });
    });
    adminRoutes.post("/coupons", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const code = cleanText(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
      const kind = COUPON_KINDS.includes(String(body.kind)) ? String(body.kind) : "percent";
      const value = toInt(body.value, 0);
      if (code.length < 2) {
        return c.json({ error: "Coupon code must be at least 2 characters (letters, numbers, - or _)." }, 400);
      }
      if (kind === "percent" && (value < 1 || value > 100)) {
        return c.json({ error: "Percent discount must be between 1 and 100." }, 400);
      }
      if (kind === "fixed" && value < 1) return c.json({ error: "Fixed discount must be at least \u09F31." }, 400);
      const stamp = nowIso();
      try {
        await c.env.DB.prepare(
          `INSERT INTO coupons (id, code, kind, value, min_subtotal, max_uses, used_count, active, expires_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
        ).bind(
          randomId(),
          code,
          kind,
          value,
          Math.max(0, toInt(body.minSubtotal, 0)),
          Math.max(0, toInt(body.maxUses, 0)),
          body.active === false ? 0 : 1,
          cleanText(body.expiresAt, 40) || null,
          stamp,
          stamp
        ).run();
      } catch (err) {
        if (String(err.message ?? "").toLowerCase().includes("unique")) {
          return c.json({ error: "A coupon with that code already exists." }, 409);
        }
        throw err;
      }
      return c.json({ ok: true, code });
    });
    adminRoutes.patch("/coupons/:id", async (c) => {
      const id = c.req.param("id");
      const existing = await c.env.DB.prepare("SELECT * FROM coupons WHERE id = ?").bind(id).first();
      if (!existing) return c.json({ error: "Coupon not found." }, 404);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const sets = [];
      const values = [];
      const set = (column, value) => {
        sets.push(`${column} = ?`);
        values.push(value);
      };
      if (body.code !== void 0) {
        const code = cleanText(body.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
        if (code.length < 2) return c.json({ error: "Coupon code must be at least 2 characters." }, 400);
        set("code", code);
      }
      if (body.kind !== void 0) {
        if (!COUPON_KINDS.includes(String(body.kind))) return c.json({ error: "Invalid coupon type." }, 400);
        set("kind", String(body.kind));
      }
      if (body.value !== void 0) {
        const value = toInt(body.value, 0);
        const kind = body.kind !== void 0 ? String(body.kind) : String(existing.kind);
        if (kind === "percent" && (value < 1 || value > 100)) {
          return c.json({ error: "Percent discount must be between 1 and 100." }, 400);
        }
        if (kind === "fixed" && value < 1) return c.json({ error: "Fixed discount must be at least \u09F31." }, 400);
        set("value", value);
      }
      if (body.minSubtotal !== void 0) set("min_subtotal", Math.max(0, toInt(body.minSubtotal, 0)));
      if (body.maxUses !== void 0) set("max_uses", Math.max(0, toInt(body.maxUses, 0)));
      if (body.active !== void 0) set("active", body.active ? 1 : 0);
      if (body.expiresAt !== void 0) set("expires_at", cleanText(body.expiresAt, 40) || null);
      if (!sets.length) return c.json({ error: "Nothing to update." }, 400);
      set("updated_at", nowIso());
      values.push(id);
      try {
        await c.env.DB.prepare(`UPDATE coupons SET ${sets.join(", ")} WHERE id = ?`).bind(...values).run();
      } catch (err) {
        if (String(err.message ?? "").toLowerCase().includes("unique")) {
          return c.json({ error: "A coupon with that code already exists." }, 409);
        }
        throw err;
      }
      return c.json({ ok: true });
    });
    adminRoutes.delete("/coupons/:id", async (c) => {
      await c.env.DB.prepare("DELETE FROM coupons WHERE id = ?").bind(c.req.param("id")).run();
      return c.json({ ok: true });
    });
    adminRoutes.get("/orders", async (c) => {
      const q = cleanText(c.req.query("q"), 80);
      const status = cleanText(c.req.query("status"), 30);
      const where = [];
      const params = [];
      if (q) {
        where.push("(order_number LIKE ? OR customer_email LIKE ? OR customer_name LIKE ?)");
        const like = `%${q}%`;
        params.push(like, like, like);
      }
      if (status && ORDER_STATUSES.includes(status)) {
        where.push("status = ?");
        params.push(status);
      }
      const sql = `SELECT id, order_number, customer_name, customer_email, total, status, payment_status, payment_gateway,
    created_at, paid_at FROM orders ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 200`;
      const rows = await c.env.DB.prepare(sql).bind(...params).all();
      return c.json({ orders: rows.results ?? [] });
    });
    adminRoutes.get("/orders/:orderNumber", async (c) => {
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      const items = await findOrderItems(c.env, order2.id);
      return c.json({ order: publicOrder(order2, items, true), timeline: orderTimeline(order2) });
    });
    adminRoutes.patch("/orders/:orderNumber", async (c) => {
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const sets = [];
      const values = [];
      if (body.status !== void 0) {
        if (!ORDER_STATUSES.includes(body.status)) return c.json({ error: "Invalid status." }, 400);
        if (body.status === "refunded") return c.json({ error: "Use the refund action to refund an order." }, 400);
        sets.push("status = ?");
        values.push(body.status);
      }
      if (body.note !== void 0) {
        sets.push("note = ?");
        values.push(cleanText(body.note, 1e3));
      }
      if (!sets.length) return c.json({ error: "Nothing to update." }, 400);
      sets.push("updated_at = ?");
      values.push(nowIso(), order2.order_number);
      await c.env.DB.prepare(`UPDATE orders SET ${sets.join(", ")} WHERE order_number = ?`).bind(...values).run();
      if (body.status === "cancelled" && order2.status !== "cancelled" && order2.payment_status !== "paid" && order2.coupon_code) {
        await releaseCoupon(c.env, order2.coupon_code);
      }
      return c.json({ ok: true });
    });
    adminRoutes.post("/orders/:orderNumber/verify-crypto", async (c) => {
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      if (order2.payment_status === "paid") return c.json({ ok: true, alreadyPaid: true });
      if (!order2.crypto_amount || !order2.crypto_address) {
        return c.json({ error: "This order has no Litecoin quote." }, 409);
      }
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const txid = cleanText(body.txid, 80).toLowerCase();
      const reused = await c.env.DB.prepare("SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?").bind(txid, order2.id).first();
      if (reused) return c.json({ error: "That transaction is already attached to another order." }, 409);
      const lookup = await lookupLitecoinTx(c.env, txid, order2.crypto_address, Number(order2.crypto_amount));
      if (!lookup.ok) return c.json({ error: lookup.reason, confirmations: lookup.confirmations ?? 0 }, 409);
      const result = await fulfilOrder(c.env, order2.order_number, {
        gateway: "litecoin",
        amount: order2.total,
        reference: txid,
        payload: lookup.payload,
        origin: c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, "") : new URL(c.req.url).origin
      });
      if (!result.ok) return c.json({ error: result.reason ?? "Could not settle this payment." }, 409);
      return c.json({ ok: true });
    });
    adminRoutes.post("/orders/:orderNumber/mark-paid", async (c) => {
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      if (order2.payment_status === "paid") return c.json({ ok: true, alreadyPaid: true });
      let body = {};
      try {
        body = await c.req.json();
      } catch {
      }
      const reference = cleanText(body.reference, 80) || order2.payment_ref || `manual-${order2.order_number}`;
      const gateway = order2.payment_gateway === "litecoin" ? "litecoin" : order2.payment_gateway === "bkash" ? "bkash" : "manual";
      const result = await fulfilOrder(c.env, order2.order_number, {
        gateway,
        amount: order2.total,
        reference,
        payload: { source: "admin-manual-check", method: gateway, reference },
        origin: c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, "") : new URL(c.req.url).origin
      });
      if (!result.ok) return c.json({ error: result.reason ?? "Could not release this order." }, 409);
      return c.json({ ok: true });
    });
    adminRoutes.post("/orders/:orderNumber/refund", async (c) => {
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      if (order2.payment_status !== "paid") return c.json({ error: "Only paid orders can be refunded." }, 409);
      const items = await findOrderItems(c.env, order2.id);
      const statements = [
        c.env.DB.prepare(
          `UPDATE orders SET payment_status = 'refunded', status = 'refunded', updated_at = ? WHERE order_number = ?`
        ).bind(nowIso(), order2.order_number),
        c.env.DB.prepare(
          `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'refund', 'refunded', ?, ?, ?)`
        ).bind(
          randomId(),
          order2.order_number,
          order2.payment_gateway ?? "manual",
          order2.total,
          JSON.stringify({ note: "Refund issued from admin dashboard" }),
          nowIso()
        )
      ];
      for (const item of items) {
        statements.push(
          c.env.DB.prepare("UPDATE products SET stock = stock + ?, updated_at = ? WHERE id = ?").bind(
            item.qty,
            nowIso(),
            item.product_id
          )
        );
      }
      await c.env.DB.batch(statements);
      if (order2.coupon_code) await releaseCoupon(c.env, order2.coupon_code);
      return c.json({ ok: true });
    });
    adminRoutes.get("/support", async (c) => {
      const rows = await c.env.DB.prepare("SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 200").all();
      return c.json({ tickets: rows.results ?? [] });
    });
    adminRoutes.patch("/support/:id", async (c) => {
      const id = c.req.param("id");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const sets = [];
      const values = [];
      if (body.status !== void 0) {
        if (!["open", "in_progress", "resolved"].includes(body.status)) return c.json({ error: "Invalid status." }, 400);
        sets.push("status = ?");
        values.push(body.status);
      }
      if (body.reply !== void 0) {
        sets.push("admin_reply = ?");
        values.push(cleanText(body.reply, 2e3));
      }
      if (!sets.length) return c.json({ error: "Nothing to update." }, 400);
      sets.push("updated_at = ?");
      values.push(nowIso(), id);
      await c.env.DB.prepare(`UPDATE support_tickets SET ${sets.join(", ")} WHERE id = ?`).bind(...values).run();
      return c.json({ ok: true });
    });
    adminRoutes.post("/upload", async (c) => {
      if (!c.env.FILES) {
        return c.json({ error: "Image storage is not configured. Add an R2 FILES bucket to enable uploads." }, 503);
      }
      let form;
      try {
        form = await c.req.formData();
      } catch {
        return c.json({ error: "Invalid upload." }, 400);
      }
      const file = form.get("file");
      if (!(file instanceof File)) return c.json({ error: "No file received." }, 400);
      if (file.size > 3 * 1024 * 1024) return c.json({ error: "Images must be under 3 MB." }, 400);
      const types = {
        "image/png": "png",
        "image/jpeg": "jpg",
        "image/webp": "webp",
        "image/gif": "gif"
      };
      const ext = types[file.type];
      if (!ext) return c.json({ error: "Use a PNG, JPG, WebP or GIF image." }, 400);
      const key = `products/${randomId(10)}.${ext}`;
      await c.env.FILES.put(key, await file.arrayBuffer(), {
        httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" }
      });
      return c.json({ ok: true, url: `/api/media/${key}` });
    });
    adminRoutes.get("/discord", async (c) => {
      return c.json(discordConfigured(c.env));
    });
    adminRoutes.post("/discord/test", async (c) => {
      const status = discordConfigured(c.env);
      if (!status.configured) {
        return c.json({ ok: false, error: "Discord is not configured. Add DISCORD_BOT_TOKEN and DISCORD_CHANNEL_ID, or DISCORD_WEBHOOK_URL." }, 400);
      }
      const result = await notifyTest(c.env);
      if (!result.ok) return c.json({ ok: false, error: result.error ?? "Discord did not accept the message." }, 502);
      return c.json({ ok: true, via: status.via });
    });
    adminRoutes.get("/email-outbox", async (c) => {
      const rows = await c.env.DB.prepare(
        "SELECT id, order_id, recipient, subject, status, error, created_at FROM email_outbox ORDER BY created_at DESC LIMIT 50"
      ).all();
      return c.json({ emails: rows.results ?? [] });
    });
  }
});

// worker/droplo.ts
function droploConfigured(env) {
  return Boolean(env.DROPLO_API_KEY);
}
function baseUrl(env) {
  const raw2 = (env.DROPLO_BASE_URL || DEFAULT_BASE).trim();
  return raw2.replace(/\/+$/, "").replace(/\/api$/, "");
}
async function api(env, endpoint, body) {
  if (!env.DROPLO_API_KEY) return { error: "bKash automatic payment is not configured yet." };
  let res;
  try {
    res = await fetch(`${baseUrl(env)}/api/${endpoint}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "DROPLOPAY-API-KEY": env.DROPLO_API_KEY
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch {
    return { error: "Could not reach the bKash payment service. Please try again." };
  }
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  if (!data || typeof data !== "object") {
    return { error: `The bKash payment service answered with an invalid response (HTTP ${res.status}).` };
  }
  if (!res.ok || data.status === false) {
    return {
      data,
      error: typeof data.message === "string" && data.message ? data.message : `The bKash payment service failed (HTTP ${res.status}).`
    };
  }
  return { data };
}
function invoiceIdOf(data, paymentUrl) {
  const clean = (value) => String(value ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 128) || void 0;
  const direct = clean(data.invoice_id ?? data.invoiceId ?? data.invoice);
  if (direct) return direct;
  try {
    const query = new URL(paymentUrl).searchParams;
    return clean(query.get("invoice_id") ?? query.get("invoiceId") ?? query.get("invoice"));
  } catch {
    return void 0;
  }
}
async function createDroploCharge(env, order2, returnUrl) {
  const result = await api(env, "checkout-v2", {
    full_name: order2.customer_name || "Customer",
    email: order2.customer_email,
    amount: String(Math.round(order2.total)),
    metadata: { order_id: order2.order_number, order_number: order2.order_number },
    redirect_url: returnUrl,
    // A cancelled payment comes back with this flag, so the page can say that
    // no payment was started instead of waiting for one.
    cancel_url: `${returnUrl}&cancelled=1`,
    webhook_url: `${new URL(returnUrl).origin}/api/webhooks/droplo`,
    return_type: "GET"
  });
  if (result.error || !result.data) return { error: result.error ?? "The bKash payment page could not be created." };
  const url = String(result.data.payment_url ?? "");
  if (!url) return { error: "The bKash payment service did not return a payment page." };
  return { paymentUrl: url, invoiceId: invoiceIdOf(result.data, url) };
}
async function verifyDroploPayment(env, invoiceId) {
  const id = String(invoiceId ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 128);
  if (!id) return { error: "Missing payment invoice id." };
  const result = await api(env, "verify-payment", { invoice_id: id });
  if (result.error || !result.data) return { error: result.error ?? "Could not verify this payment." };
  const data = result.data;
  const metadata = data.metadata ?? {};
  const amount = Number(data.amount);
  return {
    status: String(data.status ?? "").toUpperCase(),
    amount: Number.isFinite(amount) ? amount : void 0,
    reference: String(data.transaction_id ?? "") || void 0,
    orderNumber: String(metadata.order_id ?? metadata.order_number ?? "") || void 0,
    payload: data
  };
}
var DEFAULT_BASE, TIMEOUT_MS;
var init_droplo = __esm({
  "worker/droplo.ts"() {
    "use strict";
    DEFAULT_BASE = "https://blackhole.droplo.online";
    TIMEOUT_MS = 15e3;
  }
});

// worker/user-auth.ts
var user_auth_exports = {};
__export(user_auth_exports, {
  clearUserSession: () => clearUserSession,
  createUser: () => createUser,
  createUserSession: () => createUserSession,
  currentUser: () => currentUser,
  findUserByEmail: () => findUserByEmail,
  publicUser: () => publicUser,
  requireUser: () => requireUser
});
async function sessionKey2(env) {
  const secret = env.SESSION_SECRET || await getSetting(env, "session_secret") || "blackhole-fallback";
  return crypto.subtle.importKey("raw", new TextEncoder().encode(`${secret}:customer`), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
    "verify"
  ]);
}
async function sign2(env, value) {
  const key = await sessionKey2(env);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value));
  return b64url(sig);
}
async function createUserSession(c, userId) {
  const expires = Date.now() + SESSION_TTL_MS2;
  const payload = `${userId}.${expires}`;
  const token = `${payload}.${await sign2(c.env, payload)}`;
  const secure = new URL(c.req.url).protocol === "https:";
  setCookie(c, COOKIE2, token, {
    httpOnly: true,
    sameSite: "Lax",
    secure,
    path: "/",
    maxAge: SESSION_TTL_MS2 / 1e3
  });
}
function clearUserSession(c) {
  deleteCookie(c, COOKIE2, { path: "/" });
}
async function currentUser(c) {
  const token = getCookie(c, COOKIE2);
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [userId, expires, sig] = parts;
  if (!userId || !expires || Number(expires) < Date.now()) return null;
  const expected = await sign2(c.env, `${userId}.${expires}`);
  if (expected !== sig) return null;
  const user = await c.env.DB.prepare(
    "SELECT id, name, email, password_hash, created_at, updated_at FROM users WHERE id = ?"
  ).bind(userId).first();
  return user ?? null;
}
async function requireUser(c, next) {
  const user = await currentUser(c);
  if (!user) return c.json({ error: "Please sign in first." }, 401);
  c.set("user", user);
  await next();
}
async function createUser(env, name2, email, password) {
  const { hashPassword: hashPassword2 } = await Promise.resolve().then(() => (init_auth(), auth_exports));
  const id = randomId();
  const stamp = nowIso();
  const hash = await hashPassword2(password);
  await env.DB.prepare(
    "INSERT INTO users (id, name, email, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(id, name2, email, hash, stamp, stamp).run();
  return { id, name: name2, email, password_hash: hash, created_at: stamp, updated_at: stamp };
}
async function findUserByEmail(env, email) {
  return env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
}
function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, createdAt: user.created_at };
}
var COOKIE2, SESSION_TTL_MS2;
var init_user_auth = __esm({
  "worker/user-auth.ts"() {
    "use strict";
    init_cookie2();
    init_schema();
    init_util();
    COOKIE2 = "bh_user";
    SESSION_TTL_MS2 = 1e3 * 60 * 60 * 24 * 30;
  }
});

// worker/routes/public.ts
function productImage(image, category) {
  const trimmed = (image ?? "").trim();
  if (!trimmed || trimmed === "/images/placeholder.svg") {
    return CATEGORY_ART[category] ?? "/images/placeholder.svg";
  }
  return trimmed;
}
function usdtRate(env) {
  const envRate = Number(env.USDT_BDT_RATE ?? "");
  if (Number.isFinite(envRate) && envRate > 0) return envRate;
  return 130;
}
async function resolveCoupon(env, rawCode, subtotal) {
  const code = cleanText(rawCode, 40).toUpperCase();
  if (!code) return { ok: false, error: "Enter a coupon code." };
  const coupon = await env.DB.prepare("SELECT * FROM coupons WHERE code = ?").bind(code).first();
  if (!coupon || coupon.active !== 1) return { ok: false, error: "That coupon code is not valid." };
  if (coupon.expires_at && coupon.expires_at < nowIso()) return { ok: false, error: "That coupon has expired." };
  if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
    return { ok: false, error: "That coupon has reached its usage limit." };
  }
  if (subtotal < coupon.min_subtotal) {
    return {
      ok: false,
      error: `That coupon needs a subtotal of at least \u09F3${coupon.min_subtotal.toLocaleString("en-US")}.`
    };
  }
  const raw2 = coupon.kind === "percent" ? Math.round(subtotal * coupon.value / 100) : coupon.value;
  const discount = Math.max(0, Math.min(raw2, subtotal));
  if (!discount) return { ok: false, error: "That coupon does not apply to this order." };
  return { ok: true, discount, coupon };
}
async function keyAvailability(env, ids) {
  const map = /* @__PURE__ */ new Map();
  if (!ids.length) return map;
  const placeholders = ids.map(() => "?").join(",");
  const rows = await env.DB.prepare(
    `SELECT product_id AS id, COUNT(*) AS n FROM product_keys
     WHERE used = 0 AND product_id IN (${placeholders}) GROUP BY product_id`
  ).bind(...ids).all();
  for (const row of rows.results ?? []) map.set(row.id, row.n);
  return map;
}
async function reservedStock(env, ids) {
  const map = /* @__PURE__ */ new Map();
  if (!ids.length) return map;
  const placeholders = ids.map(() => "?").join(",");
  const since = new Date(Date.now() - 24 * 60 * 60 * 1e3).toISOString();
  const rows = await env.DB.prepare(
    `SELECT oi.product_id AS id, SUM(oi.qty) AS n
     FROM order_items oi JOIN orders o ON o.id = oi.order_id
     WHERE o.payment_status = 'unpaid' AND o.status <> 'cancelled' AND o.created_at > ?
       AND oi.product_id IN (${placeholders})
     GROUP BY oi.product_id`
  ).bind(since, ...ids).all();
  for (const row of rows.results ?? []) map.set(row.id, row.n);
  return map;
}
async function managedProducts(env, ids) {
  const set = /* @__PURE__ */ new Set();
  if (!ids.length) return set;
  const placeholders = ids.map(() => "?").join(",");
  const rows = await env.DB.prepare(
    `SELECT DISTINCT product_id AS id FROM product_keys WHERE product_id IN (${placeholders})`
  ).bind(...ids).all();
  for (const row of rows.results ?? []) set.add(row.id);
  return set;
}
async function stockContext(env, ids) {
  const [keys, managed, reserved] = await Promise.all([
    keyAvailability(env, ids),
    managedProducts(env, ids),
    reservedStock(env, ids)
  ]);
  return { keys, managed, reserved };
}
function effectiveStock(row, ctx) {
  const base = ctx.managed.has(row.id) ? ctx.keys.get(row.id) ?? 0 : row.stock;
  return Math.max(0, base - (ctx.reserved.get(row.id) ?? 0));
}
function serializeProduct(row, usdt, stock) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category,
    price: row.price,
    usdt: usdt ? { rate: usdt, amount: Math.round(row.price / usdt * 100) / 100 } : null,
    description: row.description,
    features: safeJsonParse(row.features, []),
    image: productImage(row.image, row.category),
    stock,
    available: stock > 0 && row.active === 1,
    featured: row.featured === 1,
    delivery: row.delivery,
    deliveryNote: row.delivery_note
  };
}
function requestOrigin(c) {
  if (c.env.APP_ORIGIN) return c.env.APP_ORIGIN.replace(/\/$/, "");
  return new URL(c.req.url).origin;
}
var publicRoutes, MANUAL_CLAIM_LIMIT, MANUAL_CLAIM_WINDOW_MS, CATEGORY_ART;
var init_public = __esm({
  "worker/routes/public.ts"() {
    "use strict";
    init_dist();
    init_payments();
    init_orders();
    init_payments();
    init_litecoin();
    init_droplo();
    init_rate_limit();
    init_discord();
    init_util();
    publicRoutes = new Hono3();
    MANUAL_CLAIM_LIMIT = 10;
    MANUAL_CLAIM_WINDOW_MS = 10 * 60 * 1e3;
    CATEGORY_ART = {
      accounts: "/images/art/minecraft-account.webp",
      capes: "/images/art/aurora-cape.webp",
      discord: "/images/art/nitro-1-month-gift.webp"
    };
    publicRoutes.post("/coupons/validate", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const subtotal = toInt(body.subtotal, 0);
      if (subtotal < 1) return c.json({ error: "Add something to your cart first." }, 400);
      const result = await resolveCoupon(c.env, String(body.code ?? ""), subtotal);
      if (!result.ok) return c.json({ error: result.error }, 400);
      return c.json({
        ok: true,
        code: result.coupon.code,
        kind: result.coupon.kind,
        value: result.coupon.value,
        discount: result.discount,
        subtotal,
        total: subtotal - result.discount
      });
    });
    publicRoutes.get("/categories", async (c) => {
      const rows = await c.env.DB.prepare("SELECT id, slug, name, label, sort_order, active FROM categories ORDER BY sort_order ASC, name ASC").all();
      return c.json({
        categories: (rows.results ?? []).map((row) => ({
          ...row,
          active: Number(row.active) === 1
        }))
      });
    });
    publicRoutes.get("/config", (c) => {
      const gateways = gatewayAvailability(c.env);
      return c.json({
        brand: {
          name: "BlackHole MarketPlace",
          tagline: "Your Digital Gaming Store.",
          discord: "https://discord.gg/HW2qz4g5hV",
          proof: "https://trustify.fun/u/1503426569769844746",
          supportEmail: c.env.SUPPORT_EMAIL ?? "support@blackhole.market"
        },
        payments: {
          sslcommerz: gateways.sslcommerz,
          aamarpay: gateways.aamarpay,
          litecoin: gateways.litecoin,
          manual: gateways.manual,
          bkashAuto: droploConfigured(c.env),
          configured: gateways.sslcommerz || gateways.aamarpay || gateways.litecoin,
          bkashNumber: c.env.BKASH_NUMBER ?? null,
          ltcAddress: c.env.LTC_ADDRESS ?? null
        }
      });
    });
    publicRoutes.get("/products", async (c) => {
      const category = cleanText(c.req.query("category"), 40);
      const search = cleanText(c.req.query("q"), 80);
      const sort = cleanText(c.req.query("sort"), 30) || "featured";
      const where = ["active = 1"];
      const params = [];
      if (category && ["accounts", "capes", "discord"].includes(category)) {
        where.push("category = ?");
        params.push(category);
      }
      if (search) {
        where.push("(name LIKE ? OR description LIKE ? OR category LIKE ?)");
        const like = `%${search}%`;
        params.push(like, like, like);
      }
      const orders = {
        featured: "featured DESC, sort_order ASC",
        "price-asc": "price ASC",
        "price-desc": "price DESC",
        name: "name ASC",
        newest: "created_at DESC"
      };
      const orderBy = orders[sort] || orders.featured;
      const rows = await c.env.DB.prepare(
        `SELECT * FROM products WHERE ${where.join(" AND ")} ORDER BY ${orderBy}`
      ).bind(...params).all();
      const list = rows.results ?? [];
      const rate = usdtRate(c.env);
      const stock = await stockContext(
        c.env,
        list.map((row) => row.id)
      );
      return c.json({
        products: list.map((row) => serializeProduct(row, rate, effectiveStock(row, stock))),
        count: list.length
      });
    });
    publicRoutes.get("/products/:slug", async (c) => {
      const slug = c.req.param("slug");
      const row = await c.env.DB.prepare("SELECT * FROM products WHERE slug = ? AND active = 1").bind(slug).first();
      if (!row) return c.json({ error: "Product not found" }, 404);
      const related = await c.env.DB.prepare(
        "SELECT * FROM products WHERE category = ? AND id != ? AND active = 1 ORDER BY featured DESC, sort_order ASC LIMIT 4"
      ).bind(row.category, row.id).all();
      const rate = usdtRate(c.env);
      const relatedRows = related.results ?? [];
      const stock = await stockContext(
        c.env,
        [row, ...relatedRows].map((item) => item.id)
      );
      return c.json({
        product: serializeProduct(row, rate, effectiveStock(row, stock)),
        related: relatedRows.map((item) => serializeProduct(item, rate, effectiveStock(item, stock)))
      });
    });
    publicRoutes.post("/orders", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const limiter = await hitRateLimit(c.env, `order-create:${clientIp(c)}`, 12, 10 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many orders from this connection. Please wait a few minutes." }, 429);
      }
      const rawItems = Array.isArray(body.items) ? body.items : [];
      if (!rawItems.length) return c.json({ error: "Your cart is empty." }, 400);
      if (rawItems.length > 20) return c.json({ error: "Too many items in one order." }, 400);
      const name2 = cleanText(body.name, 80);
      const email = normalizeEmail(cleanText(body.email, 160));
      const discord = cleanText(body.discord, 60);
      const gateway = cleanText(body.gateway, 20);
      if (name2.length < 2) return c.json({ error: "Please enter your full name." }, 400);
      if (!isValidEmail(email)) return c.json({ error: "Please enter a valid email address." }, 400);
      const ids = [...new Set(rawItems.map((i) => String(i?.id ?? "")).filter(Boolean))];
      if (!ids.length) return c.json({ error: "Your cart is empty." }, 400);
      const placeholders = ids.map(() => "?").join(",");
      const found = await c.env.DB.prepare(`SELECT * FROM products WHERE id IN (${placeholders}) AND active = 1`).bind(...ids).all();
      const productMap = new Map((found.results ?? []).map((p) => [p.id, p]));
      const stock = await stockContext(c.env, ids);
      const lines = [];
      for (const raw2 of rawItems) {
        const id2 = String(raw2?.id ?? "");
        const product = productMap.get(id2);
        const qty = toInt(raw2?.qty, 1);
        if (!product) return c.json({ error: "One of the products is no longer available." }, 409);
        if (qty < 1 || qty > 10) return c.json({ error: "Quantity must be between 1 and 10." }, 400);
        const available = effectiveStock(product, stock);
        if (available < qty) {
          return c.json(
            {
              error: available > 0 ? `Only ${available} of ${product.name} left.` : `${product.name} is out of stock.`,
              productId: product.id
            },
            409
          );
        }
        lines.push({ product, qty });
      }
      const subtotal = lines.reduce((sum, line) => sum + line.product.price * line.qty, 0);
      let discount = 0;
      let couponCode = null;
      const rawCoupon = cleanText(body.couponCode, 40);
      if (rawCoupon) {
        const coupon = await resolveCoupon(c.env, rawCoupon, subtotal);
        if (!coupon.ok) return c.json({ error: coupon.error }, 400);
        discount = coupon.discount;
        couponCode = coupon.coupon.code;
      }
      const total = subtotal - discount;
      const id = randomId(12);
      const number = orderNumber();
      const accessToken = randomId(24);
      const stamp = nowIso();
      const { currentUser: currentUser2 } = await Promise.resolve().then(() => (init_user_auth(), user_auth_exports));
      const user = await currentUser2(c);
      if (couponCode) {
        const claim = await c.env.DB.prepare(
          `UPDATE coupons SET used_count = used_count + 1, updated_at = ?
       WHERE code = ? AND active = 1 AND (max_uses = 0 OR used_count < max_uses)`
        ).bind(stamp, couponCode).run();
        if (!claim.meta?.changes) {
          return c.json({ error: "That coupon has reached its usage limit." }, 409);
        }
      }
      const statements = [
        c.env.DB.prepare(
          `INSERT INTO orders (id, order_number, access_token, customer_name, customer_email, customer_discord, user_id,
        subtotal, discount, coupon_code, total, currency, status, payment_status, payment_gateway, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BDT', 'pending_payment', 'unpaid', ?, ?, ?)`
        ).bind(
          id,
          number,
          accessToken,
          name2,
          email,
          discord || null,
          user?.id ?? null,
          subtotal,
          discount,
          couponCode,
          total,
          gateway || null,
          stamp,
          stamp
        )
      ];
      for (const line of lines) {
        statements.push(
          c.env.DB.prepare(
            `INSERT INTO order_items (id, order_id, product_id, name, category, unit_price, qty, line_total)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            randomId(),
            id,
            line.product.id,
            line.product.name,
            line.product.category,
            line.product.price,
            line.qty,
            line.product.price * line.qty
          )
        );
      }
      try {
        await c.env.DB.batch(statements);
      } catch (err) {
        if (couponCode) await releaseCoupon(c.env, couponCode);
        throw err;
      }
      await safeNotify(
        () => notifyOrderPlaced(c.env, {
          orderNumber: number,
          customerName: name2,
          customerEmail: email,
          customerDiscord: discord || null,
          total,
          paymentGateway: gateway || null,
          paymentStatus: "unpaid",
          items: lines.map((line) => ({
            name: line.product.name,
            qty: line.qty,
            lineTotal: line.product.price * line.qty
          }))
        })
      );
      let redirectUrl;
      if (gateway === "bkash" && droploConfigured(c.env)) {
        const returnUrl = `${requestOrigin(c)}/pay/manual?order=${encodeURIComponent(number)}&token=${encodeURIComponent(accessToken)}`;
        const charge = await createDroploCharge(
          c.env,
          { order_number: number, total, customer_name: name2, customer_email: email },
          returnUrl
        );
        if (charge.paymentUrl) {
          redirectUrl = charge.paymentUrl;
          await c.env.DB.prepare(
            "UPDATE orders SET payment_method = 'droplo', payment_invoice_id = ?, updated_at = ? WHERE id = ?"
          ).bind(charge.invoiceId ?? null, nowIso(), id).run();
        }
      }
      return c.json({
        orderNumber: number,
        token: accessToken,
        subtotal,
        discount,
        couponCode,
        total,
        currency: "BDT",
        paymentStatus: "unpaid",
        redirectUrl
      });
    });
    publicRoutes.post("/orders/:orderNumber/pay", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") {
        return c.json({ error: "This order is already paid.", alreadyPaid: true }, 409);
      }
      if (order2.status === "cancelled") return c.json({ error: "This order was cancelled." }, 409);
      const gateway = String(body.gateway ?? "");
      if (gateway !== "sslcommerz" && gateway !== "aamarpay" && gateway !== "litecoin") {
        return c.json({ error: "Select a valid payment method." }, 400);
      }
      if (gateway === "litecoin") {
        const quote = await createLitecoinQuote(c.env, order2);
        if (!quote.quote) {
          return c.json(
            { error: quote.error, code: quote.code, orderNumber: number, token: order2.access_token },
            quote.code === "gateway_not_configured" ? 503 : 502
          );
        }
        return c.json({ litecoin: quote.quote });
      }
      await c.env.DB.prepare("UPDATE orders SET payment_gateway = ?, updated_at = ? WHERE id = ?").bind(gateway, nowIso(), order2.id).run();
      const result = await initPayment(c.env, order2, gateway, requestOrigin(c));
      if (result.error) {
        return c.json(
          { error: result.error, code: result.code, orderNumber: number, token: order2.access_token },
          result.code === "gateway_not_configured" ? 503 : 502
        );
      }
      return c.json({ redirectUrl: result.redirectUrl });
    });
    publicRoutes.post("/orders/:orderNumber/manual", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const limiter = await hitRateLimit(
        c.env,
        `manual-claim:${clientIp(c)}`,
        MANUAL_CLAIM_LIMIT,
        MANUAL_CLAIM_WINDOW_MS
      );
      if (limiter.limited) {
        return c.json(
          { error: "Too many payment submissions from this connection. Please wait a few minutes and try again." },
          429
        );
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") return c.json({ error: "This order is already paid.", alreadyPaid: true }, 409);
      if (order2.status === "cancelled") return c.json({ error: "This order was cancelled." }, 409);
      if (order2.payment_gateway !== "bkash" && order2.payment_gateway !== "litecoin") {
        return c.json({ error: "Choose bKash or Litecoin at checkout first." }, 409);
      }
      const reference = cleanText(body.reference, 80);
      if (reference.length < 6) {
        return c.json({ error: "Enter the transaction ID from your payment (at least 6 characters)." }, 400);
      }
      if (order2.payment_gateway === "litecoin" && !/^[0-9a-f]{64}$/i.test(reference)) {
        return c.json({ error: "Enter the 64-character Litecoin transaction ID from your wallet." }, 400);
      }
      const reused = await c.env.DB.prepare(
        "SELECT order_number FROM orders WHERE LOWER(payment_ref) = LOWER(?) AND id != ?"
      ).bind(reference, order2.id).first();
      if (reused) return c.json({ error: "That transaction ID is already attached to another order." }, 409);
      const stamp = nowIso();
      await c.env.DB.batch([
        c.env.DB.prepare(
          `UPDATE orders SET payment_ref = ?, payment_method = 'manual', updated_at = ?
       WHERE id = ? AND payment_status <> 'paid'`
        ).bind(reference, stamp, order2.id),
        c.env.DB.prepare(
          `INSERT INTO payment_events (id, order_id, gateway, event_type, status, amount, payload, created_at)
       VALUES (?, ?, ?, 'claim', 'submitted', ?, ?, ?)`
        ).bind(
          randomId(),
          order2.order_number,
          order2.payment_gateway,
          Math.round(order2.total),
          JSON.stringify({ reference, method: order2.payment_gateway }),
          stamp
        )
      ]);
      await safeNotify(async () => {
        const items = await findOrderItems(c.env, order2.id);
        return notifyPaymentClaim(c.env, {
          orderNumber: order2.order_number,
          customerName: order2.customer_name,
          customerEmail: order2.customer_email,
          customerDiscord: order2.customer_discord,
          total: order2.total,
          paymentGateway: order2.payment_gateway,
          paymentStatus: order2.payment_status,
          reference,
          items: items.map((item) => ({ name: item.name, qty: item.qty, lineTotal: item.line_total }))
        });
      });
      return c.json({ ok: true, reference, awaitingVerification: true });
    });
    publicRoutes.get("/orders/track", async (c) => {
      const limiter = await hitRateLimit(c.env, `order-track:${clientIp(c)}`, 20, 10 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many lookups from this connection. Please wait a few minutes." }, 429);
      }
      const number = cleanText(c.req.query("order"), 40).toUpperCase();
      const email = normalizeEmail(cleanText(c.req.query("email"), 160));
      if (!number || !email) return c.json({ error: "Order number and email are required." }, 400);
      const order2 = await c.env.DB.prepare("SELECT * FROM orders WHERE order_number = ? COLLATE NOCASE").bind(number).first();
      if (!order2 || order2.customer_email.toLowerCase() !== email) {
        return c.json({ error: "No order matches that number and email." }, 404);
      }
      const items = await findOrderItems(c.env, order2.id);
      return c.json({
        order: publicOrder(order2, items, order2.payment_status === "paid"),
        timeline: orderTimeline(order2)
      });
    });
    publicRoutes.get("/orders/:orderNumber", async (c) => {
      const number = c.req.param("orderNumber");
      const token = cleanText(c.req.query("token"), 80);
      const order2 = await findOrder(c.env, number);
      if (!order2 || !token || order2.access_token !== token) return c.json({ error: "Order not found." }, 404);
      const items = await findOrderItems(c.env, order2.id);
      return c.json({
        order: publicOrder(order2, items, order2.payment_status === "paid"),
        timeline: orderTimeline(order2)
      });
    });
    publicRoutes.post("/orders/:orderNumber/crypto-check", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") return c.json({ paid: true, alreadyPaid: true });
      if (order2.payment_gateway !== "litecoin" || !order2.crypto_amount || !order2.crypto_address) {
        return c.json({ error: "Start a Litecoin payment for this order first." }, 409);
      }
      const txid = cleanText(body.txid, 80).toLowerCase();
      const reused = await c.env.DB.prepare("SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?").bind(txid, order2.id).first();
      if (reused) return c.json({ error: "That transaction is already attached to another order." }, 409);
      const lookup = await lookupLitecoinTx(c.env, txid, order2.crypto_address, Number(order2.crypto_amount));
      if (!lookup.ok) {
        return c.json({ error: lookup.reason, confirmations: lookup.confirmations ?? 0, pending: true }, 409);
      }
      const result = await fulfilOrder(c.env, order2.order_number, {
        gateway: "litecoin",
        amount: order2.total,
        reference: txid,
        payload: lookup.payload,
        origin: requestOrigin(c)
      });
      if (!result.ok) return c.json({ error: result.reason ?? "Could not settle this payment." }, 409);
      const fresh = await findOrder(c.env, number);
      const items = await findOrderItems(c.env, fresh.id);
      return c.json({ order: publicOrder(fresh, items, true), verified: true });
    });
    publicRoutes.post("/orders/:orderNumber/crypto-watch", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") return c.json({ paid: true, alreadyPaid: true });
      if (order2.payment_gateway !== "litecoin" || !order2.crypto_amount || !order2.crypto_address) {
        return c.json({ error: "Start a Litecoin payment for this order first." }, 409);
      }
      const since = Date.parse(order2.created_at) || Date.now() - 24 * 60 * 60 * 1e3;
      const usedRows = await c.env.DB.prepare(
        "SELECT payment_ref FROM orders WHERE payment_gateway = 'litecoin' AND payment_ref IS NOT NULL AND id != ?"
      ).bind(order2.id).all();
      const used = new Set((usedRows.results ?? []).map((row) => row.payment_ref));
      const found = await findLitecoinPayment(c.env, order2.crypto_address, Number(order2.crypto_amount), since, used);
      if (!found.ok || !found.txid) {
        return c.json({ pending: true, error: found.reason }, 409);
      }
      const result = await fulfilOrder(c.env, order2.order_number, {
        gateway: "litecoin",
        amount: order2.total,
        reference: found.txid,
        payload: found.payload,
        origin: requestOrigin(c)
      });
      if (!result.ok) return c.json({ error: result.reason ?? "Could not settle this payment." }, 409);
      const fresh = await findOrder(c.env, number);
      const items = await findOrderItems(c.env, fresh.id);
      return c.json({ order: publicOrder(fresh, items, true), verified: true });
    });
    publicRoutes.post("/orders/:orderNumber/bkash-start", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") return c.json({ error: "This order is already paid.", alreadyPaid: true }, 409);
      if (order2.status === "cancelled") return c.json({ error: "This order was cancelled." }, 409);
      if (order2.payment_gateway !== "bkash") {
        return c.json({ error: "Start a bKash payment for this order first." }, 409);
      }
      if (!droploConfigured(c.env)) {
        return c.json({ error: "bKash automatic payment is not configured yet." }, 503);
      }
      const limiter = await hitRateLimit(c.env, `bkash-start:${clientIp(c)}`, 10, 10 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many bKash payment attempts from this connection. Please wait a few minutes." }, 429);
      }
      const returnUrl = `${requestOrigin(c)}/pay/manual?order=${encodeURIComponent(number)}&token=${encodeURIComponent(order2.access_token)}`;
      const charge = await createDroploCharge(
        c.env,
        {
          order_number: order2.order_number,
          total: order2.total,
          customer_name: order2.customer_name,
          customer_email: order2.customer_email
        },
        returnUrl
      );
      if (!charge.paymentUrl) {
        return c.json({ error: charge.error ?? "Could not start the bKash payment page." }, 502);
      }
      await c.env.DB.prepare(
        "UPDATE orders SET payment_method = 'droplo', payment_invoice_id = ?, updated_at = ? WHERE id = ?"
      ).bind(charge.invoiceId ?? null, nowIso(), order2.id).run();
      return c.json({ redirectUrl: charge.paymentUrl });
    });
    publicRoutes.post("/orders/:orderNumber/bkash-check", async (c) => {
      const number = c.req.param("orderNumber");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const order2 = await findOrder(c.env, number);
      if (!order2 || order2.access_token !== String(body.token ?? "")) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.payment_status === "paid") return c.json({ paid: true, alreadyPaid: true });
      if (order2.payment_gateway !== "bkash") {
        return c.json({ error: "Start a bKash payment for this order first." }, 409);
      }
      const limiter = await hitRateLimit(c.env, `bkash-check:${clientIp(c)}`, 60, 10 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many payment checks from this connection. Please wait a minute." }, 429);
      }
      const invoiceId = cleanText(body.invoice_id, 128) || cleanText(order2.payment_invoice_id, 128);
      if (!invoiceId) {
        return c.json(
          { error: "No bKash payment was started for this order.", notStarted: true },
          409
        );
      }
      if (order2.payment_invoice_id !== invoiceId) {
        await c.env.DB.prepare(
          "UPDATE orders SET payment_invoice_id = ?, updated_at = ? WHERE id = ? AND (payment_invoice_id IS NULL OR payment_invoice_id = '')"
        ).bind(invoiceId, nowIso(), order2.id).run();
      }
      const payment = await verifyDroploPayment(c.env, invoiceId);
      if ("error" in payment) return c.json({ error: payment.error, pending: true }, 502);
      if (payment.status !== "COMPLETED") {
        return c.json(
          {
            error: `bKash has not completed this payment${payment.status ? ` (${payment.status})` : ""}. This page checks again every 20 seconds.`,
            pending: true,
            status: payment.status
          },
          409
        );
      }
      if (payment.orderNumber && payment.orderNumber !== order2.order_number) {
        return c.json({ error: "That payment belongs to another order." }, 409);
      }
      if (!payment.amount || payment.amount + 0.5 < order2.total) {
        return c.json(
          { error: `The payment amount is \u09F3${Math.round(payment.amount ?? 0)} but this order needs \u09F3${order2.total}.` },
          409
        );
      }
      const reference = payment.reference || `droplo:${invoiceId}`;
      const reused = await c.env.DB.prepare("SELECT order_number FROM orders WHERE payment_ref = ? AND id != ?").bind(reference, order2.id).first();
      if (reused) return c.json({ error: "That payment is already attached to another order." }, 409);
      const result = await fulfilOrder(c.env, order2.order_number, {
        gateway: "bkash",
        amount: payment.amount,
        reference,
        payload: payment.payload,
        origin: requestOrigin(c)
      });
      if (!result.ok) return c.json({ error: result.reason ?? "Could not settle this payment." }, 409);
      const fresh = await findOrder(c.env, number);
      const items = await findOrderItems(c.env, fresh.id);
      return c.json({ order: publicOrder(fresh, items, true), verified: true });
    });
    publicRoutes.post("/support", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const limiter = await hitRateLimit(c.env, `support:${clientIp(c)}`, 5, 60 * 60 * 1e3);
      if (limiter.limited) {
        return c.json({ error: "Too many requests from this connection. Please try again later." }, 429);
      }
      const name2 = cleanText(body.name, 80);
      const email = normalizeEmail(cleanText(body.email, 160));
      const subject = cleanText(body.subject, 120);
      const message = cleanText(body.message, 4e3);
      const orderRef = cleanText(body.orderNumber, 40);
      if (name2.length < 2) return c.json({ error: "Please enter your name." }, 400);
      if (!isValidEmail(email)) return c.json({ error: "Please enter a valid email address." }, 400);
      if (subject.length < 3) return c.json({ error: "Please add a short subject." }, 400);
      if (message.length < 10) return c.json({ error: "Please describe your issue in a little more detail." }, 400);
      const ticketNumber = `BH-SUP-${Math.floor(1e3 + Math.random() * 9e3)}`;
      await c.env.DB.prepare(
        `INSERT INTO support_tickets (id, ticket_number, name, email, subject, message, order_number, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`
      ).bind(randomId(), ticketNumber, name2, email, subject, message, orderRef || null, nowIso(), nowIso()).run();
      return c.json({ ticketNumber, message: "Your request is with our team. We reply within a few hours." });
    });
  }
});

// worker/routes/webhooks.ts
function originOf(c) {
  return c.env.APP_ORIGIN ? c.env.APP_ORIGIN.replace(/\/$/, "") : new URL(c.req.url).origin;
}
async function alreadyProcessed(env, id) {
  const row = await env.DB.prepare("SELECT id FROM webhook_events WHERE id = ?").bind(id).first();
  return Boolean(row);
}
async function remember(env, id, gateway, orderNumber2) {
  await env.DB.prepare("INSERT OR IGNORE INTO webhook_events (id, gateway, order_number, received_at) VALUES (?, ?, ?, ?)").bind(id, gateway, orderNumber2, nowIso()).run();
}
var webhookRoutes;
var init_webhooks = __esm({
  "worker/routes/webhooks.ts"() {
    "use strict";
    init_dist();
    init_orders();
    init_droplo();
    init_payments();
    init_util();
    webhookRoutes = new Hono3();
    webhookRoutes.post("/sslcommerz", async (c) => {
      let form;
      try {
        form = await c.req.formData();
      } catch {
        return c.text("Invalid payload", 400);
      }
      const tranId = String(form.get("tran_id") ?? "");
      const valId = String(form.get("val_id") ?? "");
      const status = String(form.get("status") ?? "");
      if (!tranId || !valId) return c.text("Missing transaction reference", 400);
      const eventId = `sslcommerz:${valId}:${status}`;
      if (await alreadyProcessed(c.env, eventId)) return c.text("Already processed");
      const verification = await verifySslcommerzByValId(c.env, valId);
      const definite = verification.ok || Boolean(verification.payload);
      if (definite) await remember(c.env, eventId, "sslcommerz", tranId);
      if (verification.ok) {
        await fulfilOrder(c.env, tranId, {
          gateway: "sslcommerz",
          amount: verification.amount ?? 0,
          reference: verification.reference ?? valId,
          payload: verification.payload,
          origin: originOf(c)
        });
      } else {
        await c.env.DB.prepare(
          `INSERT INTO payment_events (id, order_id, gateway, event_type, status, payload, created_at)
       VALUES (?, ?, 'sslcommerz', 'webhook', ?, ?, ?)`
        ).bind(randomId(), tranId, verification.reason ?? "invalid", JSON.stringify(verification.payload ?? {}).slice(0, 2e3), nowIso()).run();
      }
      return c.text("IPN received");
    });
    webhookRoutes.post("/droplo", async (c) => {
      let payload = null;
      try {
        payload = await c.req.json();
      } catch {
        payload = null;
      }
      const invoiceId = String(payload?.invoice_id ?? c.req.query("invoice_id") ?? "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 128);
      if (!invoiceId) return c.text("Missing invoice id", 400);
      const eventId = `droplo:${invoiceId}`;
      if (await alreadyProcessed(c.env, eventId)) return c.text("Already processed");
      const payment = await verifyDroploPayment(c.env, invoiceId);
      if ("error" in payment) return c.text("Pending", 200);
      await remember(c.env, eventId, "droplo", payment.orderNumber ?? null);
      if (payment.status !== "COMPLETED") return c.text("Pending", 200);
      if (!payment.orderNumber) return c.text("Missing order reference", 400);
      const order2 = await findOrder(c.env, payment.orderNumber);
      if (!order2) return c.text("Unknown order", 400);
      if (!order2.payment_invoice_id) {
        await c.env.DB.prepare("UPDATE orders SET payment_invoice_id = ?, updated_at = ? WHERE id = ?").bind(invoiceId, nowIso(), order2.id).run();
      }
      await fulfilOrder(c.env, order2.order_number, {
        gateway: "bkash",
        amount: payment.amount ?? 0,
        reference: payment.reference || `droplo:${invoiceId}`,
        payload: payment.payload,
        origin: originOf(c)
      });
      return c.text("OK");
    });
    webhookRoutes.post("/aamarpay", async (c) => {
      let form;
      try {
        form = await c.req.formData();
      } catch {
        return c.text("Invalid payload", 400);
      }
      const payStatus = String(form.get("pay_status") ?? form.get("status") ?? "");
      const tranId = String(form.get("mer_txnid") ?? form.get("tran_id") ?? "");
      if (!tranId) return c.text("Missing transaction reference", 400);
      const eventId = `aamarpay:${tranId}:${payStatus}`;
      if (await alreadyProcessed(c.env, eventId)) return c.text("Already processed");
      if (payStatus !== "Successful") {
        await remember(c.env, eventId, "aamarpay", tranId);
        return c.text("Ignored");
      }
      const verification = await verifyAamarpay(c.env, tranId);
      if (verification.ok || verification.payload) await remember(c.env, eventId, "aamarpay", tranId);
      if (verification.ok) {
        await fulfilOrder(c.env, tranId, {
          gateway: "aamarpay",
          amount: verification.amount ?? 0,
          reference: verification.reference ?? tranId,
          payload: verification.payload,
          origin: originOf(c)
        });
      }
      return c.text("IPN received");
    });
  }
});

// worker/routes/account.ts
async function userOrders(env, user) {
  const rows = await env.DB.prepare(
    `SELECT * FROM orders
     WHERE user_id = ? OR LOWER(customer_email) = ?
     ORDER BY created_at DESC LIMIT 100`
  ).bind(user.id, user.email).all();
  const orders = [];
  for (const order2 of rows.results ?? []) {
    const items = await findOrderItems(env, order2.id);
    orders.push({
      orderNumber: order2.order_number,
      total: order2.total,
      currency: order2.currency,
      status: order2.status,
      paymentStatus: order2.payment_status,
      createdAt: order2.created_at,
      paidAt: order2.paid_at,
      itemCount: items.reduce((sum, item) => sum + item.qty, 0),
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        qty: item.qty,
        unitPrice: item.unit_price,
        lineTotal: item.line_total,
        image: item.image ?? null,
        deliveryNote: item.delivery_note ?? null,
        deliveredItem: order2.payment_status === "paid" ? item.delivered_item : null
      }))
    });
  }
  return orders;
}
var accountRoutes, MIN_PASSWORD;
var init_account = __esm({
  "worker/routes/account.ts"() {
    "use strict";
    init_dist();
    init_auth();
    init_user_auth();
    init_orders();
    init_rate_limit();
    init_util();
    accountRoutes = new Hono3();
    MIN_PASSWORD = 8;
    accountRoutes.post("/register", async (c) => {
      const limiter = await hitRateLimit(c.env, `register:${clientIp(c)}`, 10, 15 * 60 * 1e3);
      if (limiter.limited) return c.json({ error: "Too many sign-up attempts. Please try again later." }, 429);
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const name2 = cleanText(body.name, 80);
      const email = normalizeEmail(cleanText(body.email, 160));
      const password = String(body.password ?? "");
      if (name2.length < 2) return c.json({ error: "Please enter your name." }, 400);
      if (!isValidEmail(email)) return c.json({ error: "Please enter a valid email address." }, 400);
      if (password.length < MIN_PASSWORD) {
        return c.json({ error: `Use a password of at least ${MIN_PASSWORD} characters.` }, 400);
      }
      const existing = await findUserByEmail(c.env, email);
      if (existing) return c.json({ error: "An account with that email already exists. Please sign in." }, 409);
      const user = await createUser(c.env, name2, email, password);
      await c.env.DB.prepare(
        "UPDATE orders SET user_id = ? WHERE user_id IS NULL AND LOWER(customer_email) = ?"
      ).bind(user.id, email).run();
      await createUserSession(c, user.id);
      return c.json({ ok: true, user: publicUser(user) });
    });
    accountRoutes.post("/login", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const email = normalizeEmail(cleanText(body.email, 160));
      const password = String(body.password ?? "");
      const limiter = await hitRateLimit(c.env, `user-login:${clientIp(c)}:${email}`, 10, 15 * 60 * 1e3);
      if (limiter.limited) return c.json({ error: "Too many attempts. Please try again in 15 minutes." }, 429);
      const user = email ? await findUserByEmail(c.env, email) : null;
      const valid = user ? await verifyPassword(password, user.password_hash) : false;
      if (!user || !valid) return c.json({ error: "Invalid email or password." }, 401);
      await createUserSession(c, user.id);
      return c.json({ ok: true, user: publicUser(user) });
    });
    accountRoutes.post("/logout", (c) => {
      clearUserSession(c);
      return c.json({ ok: true });
    });
    accountRoutes.get("/me", async (c) => {
      const user = await currentUser(c);
      if (!user) return c.json({ user: null });
      const count = await c.env.DB.prepare(
        `SELECT COUNT(*) AS n FROM orders WHERE payment_status = 'paid' AND (user_id = ? OR LOWER(customer_email) = ?)`
      ).bind(user.id, user.email).first();
      return c.json({ user: publicUser(user), paidOrders: count?.n ?? 0 });
    });
    accountRoutes.use("/*", requireUser);
    accountRoutes.get("/orders", async (c) => {
      const user = c.get("user");
      return c.json({ user: publicUser(user), orders: await userOrders(c.env, user) });
    });
    accountRoutes.get("/dashboard", async (c) => {
      const user = c.get("user");
      const orders = await userOrders(c.env, user);
      const paid = orders.filter((order2) => order2.paymentStatus === "paid");
      return c.json({
        user: publicUser(user),
        stats: {
          orders: orders.length,
          paidOrders: paid.length,
          spent: paid.reduce((sum, order2) => sum + order2.total, 0),
          items: paid.reduce((sum, order2) => sum + order2.itemCount, 0)
        },
        orders
      });
    });
    accountRoutes.get("/orders/:orderNumber", async (c) => {
      const user = c.get("user");
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      const owns = order2.user_id === user.id || order2.customer_email.toLowerCase() === user.email;
      if (!owns) return c.json({ error: "Order not found." }, 404);
      const items = await findOrderItems(c.env, order2.id);
      return c.json({
        order: publicOrder(order2, items, order2.payment_status === "paid"),
        timeline: orderTimeline(order2)
      });
    });
    accountRoutes.patch("/profile", async (c) => {
      const user = c.get("user");
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const name2 = cleanText(body.name, 80);
      if (name2.length < 2) return c.json({ error: "Please enter your name." }, 400);
      await c.env.DB.prepare("UPDATE users SET name = ?, updated_at = ? WHERE id = ?").bind(name2, nowIso(), user.id).run();
      return c.json({ ok: true, user: { ...publicUser(user), name: name2 } });
    });
    accountRoutes.get("/purchases", async (c) => {
      const user = c.get("user");
      const orders = (await userOrders(c.env, user)).filter((order2) => order2.paymentStatus === "paid");
      return c.json({
        purchases: orders.map((order2) => ({
          orderNumber: order2.orderNumber,
          purchaseDate: order2.paidAt ?? order2.createdAt,
          items: order2.items.map((item) => ({
            name: item.name,
            qty: item.qty,
            image: item.image,
            deliveredItem: item.deliveredItem
          }))
        }))
      });
    });
    accountRoutes.post("/orders/:orderNumber/claim", async (c) => {
      const user = c.get("user");
      const order2 = await findOrder(c.env, c.req.param("orderNumber"));
      if (!order2) return c.json({ error: "Order not found." }, 404);
      const sameEmail = order2.customer_email.toLowerCase() === user.email;
      if (!sameEmail && order2.user_id && order2.user_id !== user.id) {
        return c.json({ error: "Order not found." }, 404);
      }
      if (order2.user_id !== user.id) {
        await c.env.DB.prepare("UPDATE orders SET user_id = ?, updated_at = ? WHERE id = ?").bind(user.id, nowIso(), order2.id).run();
      }
      return c.json({ ok: true });
    });
    accountRoutes.post("/validate-cart", async (c) => {
      let body;
      try {
        body = await c.req.json();
      } catch {
        return c.json({ error: "Invalid request body" }, 400);
      }
      const ids = [...new Set((body.items ?? []).map((item) => String(item?.id ?? "")).filter(Boolean))];
      if (!ids.length) return c.json({ ok: false, error: "Your cart is empty." }, 400);
      const placeholders = ids.map(() => "?").join(",");
      const rows = await c.env.DB.prepare(
        `SELECT p.id, p.name, p.stock,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id) AS key_count,
       (SELECT COUNT(*) FROM product_keys k WHERE k.product_id = p.id AND k.used = 0) AS key_available
     FROM products p WHERE p.id IN (${placeholders}) AND p.active = 1`
      ).bind(...ids).all();
      const problems = [];
      for (const item of body.items ?? []) {
        const row = (rows.results ?? []).find((r) => r.id === String(item?.id ?? ""));
        const qty = toInt(item?.qty, 1);
        if (!row) problems.push("One of the products is no longer available.");
        else {
          const available = row.key_count > 0 ? row.key_available : row.stock;
          if (available < qty) problems.push(available > 0 ? `Only ${available} of ${row.name} left.` : `${row.name} is out of stock.`);
        }
      }
      return c.json({ ok: problems.length === 0, problems });
    });
  }
});

// worker/index.ts
var worker_exports = {};
__export(worker_exports, {
  default: () => worker_default
});
function mediaRoutes() {
  const media = new Hono3();
  media.get("/*", async (c) => {
    const key = c.req.path.replace(/^\/api\/media\//, "");
    if (!key || !c.env.FILES) return c.text("Not found", 404);
    try {
      const object = await c.env.FILES.get(key);
      if (!object) return c.text("Not found", 404);
      const headers = new Headers();
      object.writeHttpMetadata(headers);
      headers.set("etag", object.httpEtag);
      headers.set("cache-control", "public, max-age=31536000, immutable");
      return new Response(object.body, { headers });
    } catch (err) {
      console.error("media serve failed", key, err);
      return c.text("Image unavailable", 500);
    }
  });
  return media;
}
function isSpaRoute(pathname) {
  return SPA_ROUTES.has(pathname) || pathname.startsWith("/product/");
}
var app, SPA_ROUTES, worker_default;
var init_worker = __esm({
  "worker/index.ts"() {
    "use strict";
    init_dist();
    init_schema();
    init_admin();
    init_public();
    init_webhooks();
    init_account();
    app = new Hono3();
    app.use("*", async (c, next) => {
      try {
        await ensureSchema(c.env);
      } catch (err) {
        console.error("schema init failed", err);
        return c.json({ error: "Database unavailable. Please try again shortly." }, 503);
      }
      await next();
    });
    app.get("/api/health", async (c) => {
      const secret = await getSetting(c.env, "session_secret");
      return c.json({ ok: true, database: Boolean(c.env.DB), media: Boolean(c.env.FILES), session: Boolean(secret || c.env.SESSION_SECRET) });
    });
    app.route("/api", publicRoutes);
    app.route("/api/account", accountRoutes);
    app.route("/api/webhooks", webhookRoutes);
    app.route("/api/admin", adminRoutes);
    app.route("/api/media", mediaRoutes());
    app.all("/api/*", (c) => c.json({ error: "Endpoint not found" }, 404));
    SPA_ROUTES = /* @__PURE__ */ new Set([
      "/",
      "/products",
      "/accounts",
      "/capes",
      "/discord",
      "/cart",
      "/checkout",
      "/checkout/return",
      "/pay/manual",
      "/pay/litecoin",
      "/order/success",
      "/track",
      "/sale-proof",
      "/proof",
      "/support",
      "/account",
      "/login",
      "/register",
      "/blackhole"
    ]);
    app.all("*", async (c) => {
      if (!c.env.ASSETS) return c.text("Not found", 404);
      const res = await c.env.ASSETS.fetch(c.req.raw);
      if (res.ok || res.status === 304) return res;
      const url = new URL(c.req.url);
      const requestedPath = url.pathname;
      const known = isSpaRoute(requestedPath);
      const wantsHtml = (c.req.header("accept") ?? "").includes("text/html");
      if (!known && !wantsHtml) return res;
      let page = null;
      for (const pathname of ["/index.html", "/"]) {
        url.pathname = pathname;
        const candidate = await c.env.ASSETS.fetch(new Request(url.toString(), c.req.raw));
        if (candidate.ok) {
          page = candidate;
          break;
        }
      }
      if (!page) return res;
      if (known) return page;
      return new Response(page.body, { status: 404, headers: page.headers });
    });
    worker_default = app;
  }
});

// node_modules/@tursodatabase/serverless/dist/compat/index.js
var DatabaseError = class _DatabaseError extends Error {
  constructor(message, code, rawCode, cause) {
    super(message);
    this.name = "DatabaseError";
    this.code = code;
    this.rawCode = rawCode;
    this.cause = cause;
    Object.setPrototypeOf(this, _DatabaseError.prototype);
  }
};
var TimeoutError = class _TimeoutError extends DatabaseError {
  constructor(message = "Query timed out", cause) {
    super(message, "TIMEOUT", void 0, cause);
    this.name = "TimeoutError";
    Object.setPrototypeOf(this, _TimeoutError.prototype);
  }
};
function toBase64(uint8) {
  return Buffer.from(uint8.buffer, uint8.byteOffset, uint8.byteLength).toString("base64");
}
function encodeValue(value) {
  if (value === null || value === void 0) {
    return { type: "null" };
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Only finite numbers (not Infinity or NaN) can be passed as arguments");
    }
    if (Number.isSafeInteger(value)) {
      return { type: "integer", value: value.toString() };
    }
    return { type: "float", value };
  }
  if (typeof value === "bigint") {
    if (value < -(1n << 63n) || value > (1n << 63n) - 1n) {
      throw new Error("BigInt value is outside SQLite's signed 64-bit integer range");
    }
    return { type: "integer", value: value.toString() };
  }
  if (typeof value === "boolean") {
    return { type: "integer", value: value ? "1" : "0" };
  }
  if (typeof value === "string") {
    return { type: "text", value };
  }
  if (value instanceof ArrayBuffer) {
    return { type: "blob", base64: toBase64(new Uint8Array(value)) };
  }
  if (value instanceof Uint8Array) {
    return { type: "blob", base64: toBase64(value) };
  }
  return { type: "text", value: String(value) };
}
function decodeValue(value, safeIntegers = false) {
  switch (value.type) {
    case "null":
      return null;
    case "integer":
      if (safeIntegers) {
        return BigInt(value.value);
      }
      return parseInt(value.value, 10);
    case "float":
      return value.value;
    case "text":
      return value.value;
    case "blob":
      if (value.base64 !== void 0 && value.base64 !== null) {
        let b64 = value.base64;
        while (b64.length % 4 !== 0) {
          b64 += "=";
        }
        const binaryString = atob(b64);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        return Buffer.from(bytes);
      }
      return Buffer.alloc(0);
    default:
      return null;
  }
}
var ENCRYPTION_KEY_HEADER = "x-turso-encryption-key";
function buildHeaders(ctx) {
  const headers = {
    "Content-Type": "application/json"
  };
  if (ctx.authToken) {
    headers["Authorization"] = `Bearer ${ctx.authToken}`;
  }
  if (ctx.remoteEncryptionKey) {
    headers[ENCRYPTION_KEY_HEADER] = ctx.remoteEncryptionKey;
  }
  for (const [name2, value] of Object.entries(ctx.requestHeaders ?? {})) {
    if (name2.toLowerCase() === "host") {
      throw new DatabaseError("overwriting the 'Host' header is not supported");
    }
    headers[name2] = value;
  }
  return headers;
}
function buildFetchOptions(ctx, body, signal) {
  return {
    method: "POST",
    headers: buildHeaders(ctx),
    body,
    signal
  };
}
function wrapAbortError(error) {
  if (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError")) {
    throw new TimeoutError("Query timed out");
  }
  throw error;
}
async function executeCursor(ctx, request, signal) {
  let response;
  try {
    response = await fetch(`${ctx.url}/v3/cursor`, buildFetchOptions(ctx, JSON.stringify(request), signal));
  } catch (error) {
    wrapAbortError(error);
  }
  if (!response.ok) {
    let errorMessage = `HTTP error! status: ${response.status}`;
    try {
      const errorBody = await response.text();
      const errorData = JSON.parse(errorBody);
      if (errorData.message) {
        errorMessage = errorData.message;
      }
    } catch {
    }
    throw new DatabaseError(errorMessage);
  }
  const reader = response.body?.getReader();
  if (!reader) {
    throw new DatabaseError("No response body");
  }
  const decoder = new TextDecoder();
  let buffer = "";
  let cursorResponse;
  try {
    while (!cursorResponse) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const newlineIndex = buffer.indexOf("\n");
      if (newlineIndex !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (line) {
          cursorResponse = JSON.parse(line);
          break;
        }
      }
    }
  } catch (error) {
    reader.releaseLock();
    wrapAbortError(error);
  }
  if (!cursorResponse) {
    reader.releaseLock();
    throw new DatabaseError("No cursor response received");
  }
  async function* parseEntries() {
    try {
      let newlineIndex;
      while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
        const line = buffer.slice(0, newlineIndex).trim();
        buffer = buffer.slice(newlineIndex + 1);
        if (line) {
          yield JSON.parse(line);
        }
      }
      while (true) {
        let readResult;
        try {
          readResult = await reader.read();
        } catch (error) {
          wrapAbortError(error);
        }
        if (readResult.done) break;
        buffer += decoder.decode(readResult.value, { stream: true });
        while ((newlineIndex = buffer.indexOf("\n")) !== -1) {
          const line = buffer.slice(0, newlineIndex).trim();
          buffer = buffer.slice(newlineIndex + 1);
          if (line) {
            yield JSON.parse(line);
          }
        }
      }
      if (buffer.trim()) {
        yield JSON.parse(buffer.trim());
      }
    } finally {
      reader.releaseLock();
    }
  }
  return { response: cursorResponse, entries: parseEntries() };
}
async function executePipeline(ctx, request, signal) {
  let response;
  try {
    response = await fetch(`${ctx.url}/v3/pipeline`, buildFetchOptions(ctx, JSON.stringify(request), signal));
  } catch (error) {
    wrapAbortError(error);
  }
  if (!response.ok) {
    throw new DatabaseError(`HTTP error! status: ${response.status}`);
  }
  return response.json();
}
function encodeSqlArgs(args = []) {
  let positionalArgs = [];
  let namedArgs = [];
  if (Array.isArray(args)) {
    positionalArgs = args.map(encodeValue);
  } else {
    const keys = Object.keys(args);
    const isNumericKeys = keys.length > 0 && keys.every((key) => /^\d+$/.test(key));
    if (isNumericKeys) {
      const sortedKeys = keys.sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
      const maxIndex = parseInt(sortedKeys[sortedKeys.length - 1], 10);
      positionalArgs = new Array(maxIndex);
      for (const key of sortedKeys) {
        const index = parseInt(key, 10) - 1;
        positionalArgs[index] = encodeValue(args[key]);
      }
      for (let i = 0; i < positionalArgs.length; i++) {
        if (positionalArgs[i] === void 0) {
          positionalArgs[i] = { type: "null" };
        }
      }
    } else {
      namedArgs = Object.entries(args).map(([name2, value]) => ({
        name: name2,
        value: encodeValue(value)
      }));
    }
  }
  return { args: positionalArgs, namedArgs };
}
var TRANSACTION_CONTROL_KEYWORDS = /* @__PURE__ */ new Set([
  "BEGIN",
  "COMMIT",
  "END",
  "ROLLBACK",
  "SAVEPOINT",
  "RELEASE"
]);
function normalizeBatchMode(mode) {
  switch (String(mode).toLowerCase()) {
    case "write":
      return "IMMEDIATE";
    case "read":
    case "deferred":
      return "DEFERRED";
    case "immediate":
      return "IMMEDIATE";
    case "exclusive":
      return "EXCLUSIVE";
    case "concurrent":
      return "CONCURRENT";
    default:
      return String(mode).toUpperCase();
  }
}
function firstSqlKeyword(sql) {
  let offset = 0;
  while (offset < sql.length) {
    if (/\s/.test(sql[offset]) || sql[offset] === ";") {
      offset++;
      continue;
    }
    if (sql.startsWith("--", offset)) {
      const newline = sql.indexOf("\n", offset + 2);
      if (newline < 0) return void 0;
      offset = newline + 1;
      continue;
    }
    if (sql.startsWith("/*", offset)) {
      const end = sql.indexOf("*/", offset + 2);
      if (end < 0) return void 0;
      offset = end + 2;
      continue;
    }
    break;
  }
  return /^[A-Za-z]+/.exec(sql.slice(offset))?.[0].toUpperCase();
}
function batchInputError(index, message) {
  const error = new DatabaseError(`batch statement ${index} failed: ${message}`);
  error.batchIndex = index;
  error.batchResults = [];
  return error;
}
function normalizeUrl(url) {
  return url.replace(/^(libsql|turso):\/\//, "https://").replace(/\/+$/, "");
}
function isValidIdentifier(str) {
  return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(str);
}
var Session = class _Session {
  constructor(config2) {
    this.baton = null;
    this.autocommit = true;
    for (const name2 of Object.keys(config2.requestHeaders ?? {})) {
      if (name2.toLowerCase() === "host") {
        throw new DatabaseError("overwriting the 'Host' header is not supported");
      }
    }
    this.config = config2;
    this.baseUrl = normalizeUrl(config2.url);
  }
  httpContext(queryOptions) {
    let requestHeaders = this.config.requestHeaders;
    if (queryOptions?.requestHeaders) {
      requestHeaders = { ...requestHeaders, ...queryOptions.requestHeaders };
    }
    return {
      url: this.baseUrl,
      authToken: this.config.authToken,
      remoteEncryptionKey: this.config.remoteEncryptionKey,
      requestHeaders
    };
  }
  /**
   * Whether the connection is currently inside a transaction.
   *
   * Derived from the server's authoritative `get_autocommit` answer (the same
   * value as `sqlite3_get_autocommit()`), which we refresh on every pipeline
   * request. This is the only reliable signal: a non-null baton does NOT imply
   * a transaction — the server also keeps the stream open for stored SQL or
   * pragma side effects.
   */
  get inTransaction() {
    return !this.autocommit;
  }
  /**
   * Refresh the cached autocommit status from a pipeline response, reading the
   * answer to the `get_autocommit` request we append to every pipeline call.
   */
  updateAutocommit(response) {
    if (!response.results) {
      return;
    }
    for (const result of response.results) {
      if (result.type === "ok" && result.response?.type === "get_autocommit" && typeof result.response.is_autocommit === "boolean") {
        this.autocommit = result.response.is_autocommit;
        return;
      }
    }
  }
  createAbortSignal(queryOptions) {
    const timeout = queryOptions?.queryTimeout ?? this.config.defaultQueryTimeout;
    if (timeout != null && timeout > 0) {
      return AbortSignal.timeout(timeout);
    }
    return void 0;
  }
  /**
   * Describe a SQL statement to get its column metadata.
   * 
   * @param sql - The SQL statement to describe
   * @returns Promise resolving to the statement description
   */
  async describe(sql, queryOptions) {
    const request = {
      baton: this.baton,
      requests: [
        { type: "describe", sql },
        { type: "get_autocommit" }
      ]
    };
    let response;
    try {
      response = await executePipeline(this.httpContext(queryOptions), request, this.createAbortSignal(queryOptions));
    } catch (e) {
      this.baton = null;
      this.autocommit = true;
      throw e;
    }
    this.baton = response.baton;
    if (response.base_url) {
      this.baseUrl = normalizeUrl(response.base_url);
    }
    this.updateAutocommit(response);
    if (response.results && response.results[0]) {
      const result = response.results[0];
      if (result.type === "error") {
        throw new DatabaseError(result.error?.message || "Describe execution failed", result.error?.code);
      }
      if (result.response?.type === "describe" && result.response.result) {
        return result.response.result;
      }
    }
    throw new DatabaseError("Unexpected describe response");
  }
  /**
   * Execute a SQL statement and return all results.
   *
   * @param sql - The SQL statement to execute
   * @param args - Optional array of parameter values or object with named parameters
   * @param safeIntegers - Whether to return integers as BigInt
   * @returns Promise resolving to the complete result set
   */
  async execute(sql, args = [], safeIntegers = false, queryOptions) {
    const { response, entries } = await this.executeRaw(sql, args, queryOptions);
    const result = await this.processCursorEntries(entries, safeIntegers);
    return result;
  }
  /**
   * A trailing batch step gated on `is_autocommit`, appended to every cursor
   * request. The cursor endpoint cannot carry a `get_autocommit` probe, so
   * whether this step executed tells us the connection's transaction state
   * without an extra round trip.
   */
  static autocommitProbeStep() {
    return {
      stmt: { sql: "SELECT 1", args: [], named_args: [], want_rows: false },
      condition: { type: "is_autocommit" }
    };
  }
  /**
   * Filter the probe step's entries out of a cursor stream and update the
   * cached transaction state from whether the probe executed. The probe is
   * always the last step, so everything after its step_begin belongs to it.
   *
   * If the stream ends abnormally (fatal error entry, a probe error, or the
   * consumer stops iterating early) the probe answer is unreliable, so the
   * state is refreshed with a fallback pipeline request instead.
   */
  async *trackAutocommit(entries, probeIdx, queryOptions) {
    let sawProbe = false;
    let unreliable = false;
    let completed = false;
    try {
      for await (const entry of entries) {
        if (entry.type === "step_begin" && entry.step === probeIdx) {
          sawProbe = true;
          continue;
        }
        if (sawProbe && (entry.type === "row" || entry.type === "step_end")) {
          continue;
        }
        if (entry.type === "error" || entry.type === "step_error" && entry.step === probeIdx) {
          unreliable = true;
          if (entry.type === "step_error") {
            continue;
          }
        }
        yield entry;
      }
      completed = true;
    } finally {
      if (completed && !unreliable) {
        this.autocommit = sawProbe;
      } else {
        await this.refreshAutocommit(queryOptions);
      }
    }
  }
  /**
   * Execute a SQL statement and return the raw response and entries.
   *
   * @param sql - The SQL statement to execute
   * @param args - Optional array of parameter values or object with named parameters
   * @returns Promise resolving to the raw response and cursor entries
   */
  async executeRaw(sql, args = [], queryOptions) {
    const encodedArgs = encodeSqlArgs(args);
    const request = {
      baton: this.baton,
      batch: {
        steps: [{
          stmt: {
            sql,
            args: encodedArgs.args,
            named_args: encodedArgs.namedArgs,
            want_rows: true
          }
        }, _Session.autocommitProbeStep()]
      }
    };
    let result;
    try {
      result = await executeCursor(this.httpContext(queryOptions), request, this.createAbortSignal(queryOptions));
    } catch (e) {
      this.baton = null;
      this.autocommit = true;
      throw e;
    }
    const { response, entries } = result;
    this.baton = response.baton;
    if (response.base_url) {
      this.baseUrl = normalizeUrl(response.base_url);
    }
    return { response, entries: this.trackAutocommit(entries, 1, queryOptions) };
  }
  /**
   * Refresh the cached transaction state with a standalone `get_autocommit`
   * pipeline request. Errors are not rethrown — this runs from generator
   * cleanup where an exception would mask the original failure; a dead stream
   * means the server rolled back, so the state resets to autocommit instead.
   */
  async refreshAutocommit(queryOptions) {
    const request = {
      baton: this.baton,
      requests: [{ type: "get_autocommit" }]
    };
    let response;
    try {
      response = await executePipeline(this.httpContext(), request, this.createAbortSignal(queryOptions));
    } catch {
      this.baton = null;
      this.autocommit = true;
      return;
    }
    this.baton = response.baton;
    if (response.base_url) {
      this.baseUrl = normalizeUrl(response.base_url);
    }
    this.updateAutocommit(response);
  }
  /**
   * Process cursor entries into a structured result.
   *
   * @param entries - Async generator of cursor entries
   * @returns Promise resolving to the processed result
   */
  async processCursorEntries(entries, safeIntegers = false) {
    let columns = [];
    let columnTypes = [];
    let rows = [];
    let rowsAffected = 0;
    let lastInsertRowid;
    for await (const entry of entries) {
      switch (entry.type) {
        case "step_begin":
          if (entry.cols) {
            columns = entry.cols.map((col) => col.name);
            columnTypes = entry.cols.map((col) => col.decltype || "");
          }
          break;
        case "row":
          if (entry.row) {
            const decodedRow = entry.row.map((value) => decodeValue(value, safeIntegers));
            const rowObject = this.createRowObject(decodedRow, columns);
            rows.push(rowObject);
          }
          break;
        case "step_end":
          if (entry.affected_row_count !== void 0) {
            rowsAffected = entry.affected_row_count;
          }
          if (entry.last_insert_rowid !== void 0 && entry.last_insert_rowid !== null) {
            lastInsertRowid = typeof entry.last_insert_rowid === "number" ? entry.last_insert_rowid : parseInt(entry.last_insert_rowid, 10);
          }
          break;
        case "step_error":
        case "error":
          throw new DatabaseError(entry.error?.message || "SQL execution failed", entry.error?.code);
      }
    }
    return {
      columns,
      columnTypes,
      rows,
      rowsAffected,
      lastInsertRowid
    };
  }
  /**
   * Create a row object with both array and named property access.
   * 
   * @param values - Array of column values
   * @param columns - Array of column names
   * @returns Row object with dual access patterns
   */
  createRowObject(values, columns) {
    const row = [...values];
    columns.forEach((column, index) => {
      if (column && isValidIdentifier(column) && !Object.prototype.hasOwnProperty.call(row, column)) {
        Object.defineProperty(row, column, {
          value: values[index],
          enumerable: false,
          writable: false,
          configurable: true
        });
      }
    });
    return row;
  }
  createObjectRow(values, columns) {
    const row = {};
    columns.forEach((column, index) => {
      row[column] = values[index];
    });
    return row;
  }
  /**
   * Execute multiple SQL statements in a batch.
   *
   * The batch is sent as a single `batch` request on the pipeline
   * endpoint (PROTOCOL.md section 6.2), so the whole batch completes in
   * one round-trip. Each statement is gated on its predecessor
   * succeeding, so execution stops at the first failure. When `mode` is
   * set, the request also carries `BEGIN <mode>` / `COMMIT` / `ROLLBACK`
   * steps using the server-side condition chain, giving atomic
   * execution. When `mode` is omitted, the statements run under
   * autocommit (or whatever transaction is already active on this
   * stream).
   *
   * @param statements - Array of SQL statements to execute.
   * @param mode - Optional locking mode; when set, the batch executes
   *   atomically. Accepts the same values as `Database.transaction(...)`
   *   variants: `"deferred"`, `"immediate"`, `"exclusive"`, `"concurrent"`.
   * @param safeIntegers - When true, integer column values are decoded as
   *   BigInt rather than Number.
   * @returns Promise resolving to an array of per-statement results — one
   *   per input statement, in order — each carrying that statement's
   *   `columns`, `columnTypes`, `rows`, `rowsAffected`, `lastInsertRowid`,
   *   and the server-side execution statistics `rowsRead`, `rowsWritten`,
   *   and `queryDurationMs`. On failure the thrown `DatabaseError` carries
   *   `batchIndex` (the failing statement) and `batchResults` (the results
   *   of the statements that completed).
   */
  async batch(statements, mode, queryOptions, safeIntegers = false, raw2 = false) {
    const userSteps = statements.map((statement, index) => {
      if (typeof statement === "string") {
        return {
          stmt: { sql: statement, args: [], named_args: [], want_rows: true }
        };
      }
      let encodedArgs;
      try {
        encodedArgs = encodeSqlArgs(statement.args ?? []);
      } catch (e) {
        throw batchInputError(index, e?.message ?? String(e));
      }
      return {
        stmt: {
          sql: statement.sql,
          args: encodedArgs.args,
          named_args: encodedArgs.namedArgs,
          want_rows: true
        }
      };
    });
    if (mode !== void 0) {
      for (let index = 0; index < statements.length; index++) {
        const statement = statements[index];
        const sql = typeof statement === "string" ? statement : statement.sql;
        const keyword = firstSqlKeyword(sql);
        if (keyword !== void 0 && TRANSACTION_CONTROL_KEYWORDS.has(keyword)) {
          throw batchInputError(index, `${keyword} is not allowed in an atomic batch`);
        }
      }
    }
    let steps;
    let firstUserStepIdx = 0;
    let beginIdx = -1;
    let commitIdx = -1;
    let rollbackIdx = -1;
    if (mode === void 0) {
      steps = userSteps.map(
        (step, i) => i === 0 ? step : { ...step, condition: { type: "ok", step: i - 1 } }
      );
    } else {
      beginIdx = 0;
      firstUserStepIdx = 1;
      const lastUserStepIdx = userSteps.length;
      commitIdx = lastUserStepIdx + 1;
      rollbackIdx = commitIdx + 1;
      steps = [
        { stmt: { sql: `BEGIN ${normalizeBatchMode(mode)}`, args: [], named_args: [], want_rows: false } },
        ...userSteps.map((step, i) => ({
          ...step,
          condition: { type: "ok", step: i === 0 ? beginIdx : firstUserStepIdx + i - 1 }
        })),
        {
          stmt: { sql: "COMMIT", args: [], named_args: [], want_rows: false },
          condition: { type: "ok", step: lastUserStepIdx }
        },
        {
          stmt: { sql: "ROLLBACK", args: [], named_args: [], want_rows: false },
          condition: {
            type: "and",
            conds: [
              { type: "ok", step: beginIdx },
              { type: "not", cond: { type: "ok", step: commitIdx } }
            ]
          }
        }
      ];
    }
    const request = {
      baton: this.baton,
      requests: [
        { type: "batch", batch: { steps } },
        { type: "get_autocommit" }
      ]
    };
    let response;
    try {
      response = await executePipeline(this.httpContext(queryOptions), request, this.createAbortSignal(queryOptions));
    } catch (e) {
      this.baton = null;
      this.autocommit = true;
      throw e;
    }
    this.baton = response.baton;
    if (response.base_url) {
      this.baseUrl = normalizeUrl(response.base_url);
    }
    this.updateAutocommit(response);
    const first = response.results?.[0];
    if (!first) {
      throw new DatabaseError("missing batch result in pipeline response");
    }
    if (first.type === "error") {
      throw new DatabaseError(first.error?.message || "Batch execution failed", first.error?.code);
    }
    if (first.response?.type !== "batch") {
      throw new DatabaseError(`expected batch result in pipeline response, got ${first.response?.type}`);
    }
    const batchResult = first.response.result;
    const stepResults = batchResult?.step_results;
    const stepErrors = batchResult?.step_errors;
    if (!Array.isArray(stepResults) || !Array.isArray(stepErrors) || stepResults.length !== steps.length || stepErrors.length !== steps.length) {
      throw new DatabaseError("batch response does not have one result and one error per step");
    }
    const results = statements.map((_, i) => {
      const stepResult = stepResults[firstUserStepIdx + i];
      return stepResult ? this.decodeBatchStepResult(stepResult, safeIntegers, raw2) : null;
    });
    const rollbackError = rollbackIdx >= 0 ? stepErrors[rollbackIdx] : null;
    const throwStepError = (error, batchIndex) => {
      const e = new DatabaseError(error?.message || "Batch execution failed", error?.code);
      if (batchIndex !== void 0) {
        e.batchIndex = batchIndex;
      }
      e.batchResults = results;
      if (rollbackError) {
        e.rollbackError = new DatabaseError(
          rollbackError.message || "Batch rollback failed",
          rollbackError.code
        );
      }
      throw e;
    };
    if (beginIdx >= 0 && stepErrors[beginIdx]) {
      throwStepError(stepErrors[beginIdx]);
    }
    for (let i = 0; i < userSteps.length; i++) {
      const stepError = stepErrors[firstUserStepIdx + i];
      if (stepError) {
        throwStepError(stepError, i);
      }
    }
    if (commitIdx >= 0 && stepErrors[commitIdx]) {
      throwStepError(stepErrors[commitIdx]);
    }
    if (rollbackError) {
      const error = new DatabaseError(
        rollbackError.message || "Batch rollback failed",
        rollbackError.code
      );
      error.batchResults = results;
      throw error;
    }
    if (results.some((result) => result === null)) {
      throw new DatabaseError("batch response is missing statement results");
    }
    return results;
  }
  /** Decode one statement result of a batch response (section 8.4) into
   * the per-statement result shape returned by `batch()`. */
  decodeBatchStepResult(stepResult, safeIntegers, raw2) {
    const columns = (stepResult.cols ?? []).map((col) => col.name ?? "");
    const columnTypes = (stepResult.cols ?? []).map((col) => col.decltype || "");
    const rows = (stepResult.rows ?? []).map((row) => {
      const decoded = row.map((value) => decodeValue(value, safeIntegers));
      return raw2 ? decoded : this.createObjectRow(decoded, columns);
    });
    let lastInsertRowid;
    if (stepResult.last_insert_rowid !== void 0 && stepResult.last_insert_rowid !== null) {
      lastInsertRowid = typeof stepResult.last_insert_rowid === "number" ? stepResult.last_insert_rowid : parseInt(stepResult.last_insert_rowid, 10);
    }
    const resultSet = {
      columns,
      columnTypes,
      rows,
      rowsAffected: columns.length > 0 ? 0 : stepResult.affected_row_count ?? 0,
      rowsRead: stepResult.rows_read,
      rowsWritten: stepResult.rows_written,
      queryDurationMs: stepResult.query_duration_ms
    };
    if (lastInsertRowid !== void 0) {
      resultSet.lastInsertRowid = lastInsertRowid;
    }
    return resultSet;
  }
  /**
   * Execute a sequence of SQL statements separated by semicolons.
   * 
   * @param sql - SQL string containing multiple statements separated by semicolons
   * @returns Promise resolving when all statements are executed
   */
  async sequence(sql, queryOptions) {
    const request = {
      baton: this.baton,
      requests: [
        { type: "sequence", sql },
        { type: "get_autocommit" }
      ]
    };
    let seqResponse;
    try {
      seqResponse = await executePipeline(this.httpContext(queryOptions), request, this.createAbortSignal(queryOptions));
    } catch (e) {
      this.baton = null;
      this.autocommit = true;
      throw e;
    }
    this.baton = seqResponse.baton;
    if (seqResponse.base_url) {
      this.baseUrl = normalizeUrl(seqResponse.base_url);
    }
    this.updateAutocommit(seqResponse);
    if (seqResponse.results && seqResponse.results[0]) {
      const result = seqResponse.results[0];
      if (result.type === "error") {
        throw new DatabaseError(result.error?.message || "Sequence execution failed", result.error?.code);
      }
    }
  }
  /**
   * Close the session.
   *
   * This sends a close request to the server to properly clean up the stream
   * before resetting the local state.
   */
  async close() {
    if (this.baton) {
      try {
        const request = {
          baton: this.baton,
          requests: [{
            type: "close"
          }]
        };
        await executePipeline(this.httpContext(), request);
      } catch {
      }
    }
    this.baton = null;
    this.baseUrl = "";
    this.autocommit = true;
  }
};
var AsyncLock = class {
  constructor() {
    this.locked = false;
    this.queue = [];
  }
  async acquire() {
    if (!this.locked) {
      this.locked = true;
      return;
    }
    return new Promise((resolve) => {
      this.queue.push(resolve);
    });
  }
  release() {
    const next = this.queue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
};
var LibsqlError = class extends Error {
  constructor(message, code, extendedCode, rawCode, cause) {
    super(message);
    this.name = "LibsqlError";
    this.code = code;
    this.extendedCode = extendedCode;
    this.rawCode = rawCode;
    this.cause = cause;
  }
};
var LibSQLClient = class {
  constructor(config2) {
    this.execLock = new AsyncLock();
    this._closed = false;
    this._defaultSafeIntegers = false;
    this.validateConfig(config2);
    const sessionConfig = {
      url: config2.url,
      authToken: config2.authToken || "",
      remoteEncryptionKey: config2.remoteEncryptionKey
    };
    this.sessionConfig = sessionConfig;
    this.session = new Session(sessionConfig);
  }
  validateConfig(config2) {
    const unsupportedOptions = [];
    if (config2.encryptionKey !== void 0) {
      unsupportedOptions.push({ key: "encryptionKey", value: config2.encryptionKey });
    }
    if (config2.syncUrl !== void 0) {
      unsupportedOptions.push({ key: "syncUrl", value: config2.syncUrl });
    }
    if (config2.syncInterval !== void 0) {
      unsupportedOptions.push({ key: "syncInterval", value: config2.syncInterval });
    }
    if (config2.readYourWrites !== void 0) {
      unsupportedOptions.push({ key: "readYourWrites", value: config2.readYourWrites });
    }
    if (config2.offline !== void 0) {
      unsupportedOptions.push({ key: "offline", value: config2.offline });
    }
    if (config2.tls !== void 0) {
      unsupportedOptions.push({ key: "tls", value: config2.tls });
    }
    if (config2.intMode !== void 0) {
      unsupportedOptions.push({ key: "intMode", value: config2.intMode });
    }
    if (config2.fetch !== void 0) {
      unsupportedOptions.push({ key: "fetch", value: config2.fetch });
    }
    if (config2.concurrency !== void 0) {
      unsupportedOptions.push({ key: "concurrency", value: config2.concurrency });
    }
    if (unsupportedOptions.length > 0) {
      const optionsList = unsupportedOptions.map((opt) => `'${opt.key}'`).join(", ");
      throw new LibsqlError(
        `Unsupported configuration options: ${optionsList}. Only 'url', 'authToken', and 'remoteEncryptionKey' are supported in the serverless compatibility layer.`,
        "UNSUPPORTED_CONFIG"
      );
    }
    if (!config2.url) {
      throw new LibsqlError("Missing required 'url' configuration option", "MISSING_URL");
    }
  }
  get closed() {
    return this._closed;
  }
  get protocol() {
    return "http";
  }
  normalizeStatement(stmt) {
    if (typeof stmt === "string") {
      return { sql: stmt, args: [] };
    }
    const args = stmt.args || [];
    if (Array.isArray(args)) {
      return { sql: stmt.sql, args };
    }
    return { sql: stmt.sql, args: Object.values(args) };
  }
  convertResult(result) {
    const resultSet = {
      columns: result.columns || [],
      columnTypes: result.columnTypes || [],
      rows: result.rows || [],
      rowsAffected: result.rowsAffected || 0,
      lastInsertRowid: result.lastInsertRowid != null ? BigInt(result.lastInsertRowid) : void 0,
      toJSON() {
        return {
          columns: this.columns,
          columnTypes: this.columnTypes,
          rows: this.rows,
          rowsAffected: this.rowsAffected,
          lastInsertRowid: this.lastInsertRowid?.toString()
        };
      }
    };
    return resultSet;
  }
  /** Wrap a batch failure in a LibsqlError, preserving the per-statement
   * metadata batch() attaches. */
  wrapBatchError(error) {
    const wrapped = mapDatabaseError(error, "BATCH_ERROR");
    if (error?.batchIndex !== void 0) {
      wrapped.batchIndex = error.batchIndex;
    }
    if (error?.batchResults !== void 0) {
      wrapped.batchResults = error.batchResults.map(
        (result) => result === null ? null : this.convertBatchResult(result)
      );
    }
    return wrapped;
  }
  convertBatchResult(result) {
    return this.convertResult(result);
  }
  normalizeBatchOptions(options) {
    if (options != null && typeof options === "object") {
      return {
        mode: options.mode,
        raw: options.raw === true
      };
    }
    return {
      mode: options,
      raw: false
    };
  }
  async execute(stmtOrSql, args) {
    await this.execLock.acquire();
    try {
      if (this._closed) {
        throw new LibsqlError("Client is closed", "CLIENT_CLOSED");
      }
      let normalizedStmt;
      if (typeof stmtOrSql === "string") {
        const normalizedArgs = args ? Array.isArray(args) ? args : Object.values(args) : [];
        normalizedStmt = { sql: stmtOrSql, args: normalizedArgs };
      } else {
        normalizedStmt = this.normalizeStatement(stmtOrSql);
      }
      const result = await this.session.execute(normalizedStmt.sql, normalizedStmt.args, this._defaultSafeIntegers);
      return this.convertResult(result);
    } catch (error) {
      if (error instanceof LibsqlError) {
        throw error;
      }
      throw mapDatabaseError(error, "EXECUTE_ERROR");
    } finally {
      this.execLock.release();
    }
  }
  async batch(stmts, options) {
    await this.execLock.acquire();
    try {
      if (this._closed) {
        throw new LibsqlError("Client is closed", "CLIENT_CLOSED");
      }
      if (!Array.isArray(stmts)) {
        throw new TypeError("Expected first argument to be an array of statements");
      }
      const { mode, raw: raw2 } = this.normalizeBatchOptions(options);
      const batchMode = mode ?? "deferred";
      const results = await this.session.batch(
        stmts,
        batchMode,
        void 0,
        this._defaultSafeIntegers,
        raw2
      );
      return results.map((result) => this.convertBatchResult(result));
    } catch (error) {
      if (error instanceof LibsqlError) {
        throw error;
      }
      throw this.wrapBatchError(error);
    } finally {
      this.execLock.release();
    }
  }
  async migrate(stmts) {
    return this.batch(stmts, "write");
  }
  modeToBeginSql(mode) {
    switch (mode) {
      case "write":
        return "BEGIN IMMEDIATE";
      case "deferred":
        return "BEGIN DEFERRED";
      case "read":
      default:
        return "BEGIN";
    }
  }
  async transaction(mode) {
    await this.execLock.acquire();
    if (this._closed) {
      this.execLock.release();
      throw new LibsqlError("Client is closed", "CLIENT_CLOSED");
    }
    const txSession = new Session(this.sessionConfig);
    let txClosed = false;
    let cleanupStarted = false;
    const ensureOpen = () => {
      if (txClosed) {
        throw new LibsqlError("Transaction is closed", "TRANSACTION_CLOSED");
      }
    };
    const closeTx = async () => {
      if (cleanupStarted) return;
      cleanupStarted = true;
      txClosed = true;
      try {
        await txSession.close();
      } finally {
        this.execLock.release();
      }
    };
    const executeInTx = async (stmt) => {
      ensureOpen();
      const normalized = this.normalizeStatement(stmt);
      try {
        const result = await txSession.execute(normalized.sql, normalized.args, this._defaultSafeIntegers);
        return this.convertResult(result);
      } catch (error) {
        throw mapDatabaseError(error, "EXECUTE_ERROR");
      }
    };
    try {
      await txSession.sequence(this.modeToBeginSql(mode));
    } catch (error) {
      await closeTx();
      throw mapDatabaseError(error, "BEGIN_ERROR");
    }
    return {
      execute: async (stmtOrSql, args) => {
        if (typeof stmtOrSql === "string") {
          const normalizedArgs = args ? Array.isArray(args) ? args : Object.values(args) : [];
          return executeInTx({ sql: stmtOrSql, args: normalizedArgs });
        }
        return executeInTx(stmtOrSql);
      },
      batch: async (stmts) => {
        ensureOpen();
        if (!Array.isArray(stmts)) {
          throw new TypeError("Expected first argument to be an array of statements");
        }
        try {
          const results = await txSession.batch(
            stmts,
            void 0,
            void 0,
            this._defaultSafeIntegers
          );
          return results.map((result) => this.convertBatchResult(result));
        } catch (error) {
          if (error instanceof LibsqlError) {
            throw error;
          }
          throw this.wrapBatchError(error);
        }
      },
      executeMultiple: async (sql) => {
        ensureOpen();
        try {
          await txSession.sequence(sql);
        } catch (error) {
          throw mapDatabaseError(error, "EXECUTE_MULTIPLE_ERROR");
        }
      },
      commit: async () => {
        ensureOpen();
        try {
          await txSession.sequence("COMMIT");
        } catch (error) {
          throw mapDatabaseError(error, "COMMIT_ERROR");
        } finally {
          await closeTx();
        }
      },
      rollback: async () => {
        ensureOpen();
        try {
          await txSession.sequence("ROLLBACK");
        } catch (error) {
          throw mapDatabaseError(error, "ROLLBACK_ERROR");
        } finally {
          await closeTx();
        }
      },
      close: () => {
        if (txClosed) return;
        txClosed = true;
        void txSession.sequence("ROLLBACK").catch(() => void 0).finally(() => {
          void closeTx();
        });
      },
      get closed() {
        return txClosed;
      }
    };
  }
  async executeMultiple(sql) {
    await this.execLock.acquire();
    try {
      if (this._closed) {
        throw new LibsqlError("Client is closed", "CLIENT_CLOSED");
      }
      await this.session.sequence(sql);
    } catch (error) {
      if (error instanceof LibsqlError) {
        throw error;
      }
      throw mapDatabaseError(error, "EXECUTE_MULTIPLE_ERROR");
    } finally {
      this.execLock.release();
    }
  }
  async sync() {
    throw new LibsqlError("Sync not supported for remote databases", "NOT_SUPPORTED");
  }
  close() {
    this._closed = true;
    this.session.close().catch((error) => {
      console.error("Error closing session:", error);
    });
  }
  reconnect() {
    const wasOpen = !this._closed;
    this._closed = false;
    if (wasOpen) {
      this.session.close().catch((error) => {
        console.error("Error closing session during reconnect:", error);
      });
    }
    this.session = new Session(this.sessionConfig);
  }
};
function createClient(config2) {
  return new LibSQLClient(config2);
}
var sqliteBaseErrorCodes = /* @__PURE__ */ new Set([
  "SQLITE_ERROR",
  "SQLITE_INTERNAL",
  "SQLITE_PERM",
  "SQLITE_ABORT",
  "SQLITE_BUSY",
  "SQLITE_LOCKED",
  "SQLITE_NOMEM",
  "SQLITE_READONLY",
  "SQLITE_INTERRUPT",
  "SQLITE_IOERR",
  "SQLITE_CORRUPT",
  "SQLITE_NOTFOUND",
  "SQLITE_FULL",
  "SQLITE_CANTOPEN",
  "SQLITE_PROTOCOL",
  "SQLITE_EMPTY",
  "SQLITE_SCHEMA",
  "SQLITE_TOOBIG",
  "SQLITE_CONSTRAINT",
  "SQLITE_MISMATCH",
  "SQLITE_MISUSE",
  "SQLITE_NOLFS",
  "SQLITE_AUTH",
  "SQLITE_FORMAT",
  "SQLITE_RANGE",
  "SQLITE_NOTADB",
  "SQLITE_NOTICE",
  "SQLITE_WARNING"
]);
function parseErrorCode(serverCode) {
  if (sqliteBaseErrorCodes.has(serverCode)) {
    return { code: serverCode };
  }
  for (const base of sqliteBaseErrorCodes) {
    if (serverCode.startsWith(base + "_")) {
      return { code: base, extendedCode: serverCode };
    }
  }
  return { code: serverCode };
}
function mapDatabaseError(error, fallbackCode) {
  if (error instanceof DatabaseError && error.code) {
    const { code, extendedCode } = parseErrorCode(error.code);
    return new LibsqlError(error.message, code, extendedCode, error.rawCode, error);
  }
  const cause = error instanceof Error ? error : void 0;
  return new LibsqlError(error.message ?? String(error), fallbackCode, void 0, void 0, cause);
}

// worker/turso.ts
var TursoPrepared = class _TursoPrepared {
  sql;
  args;
  client;
  next = null;
  constructor(client, sql, args) {
    this.client = client;
    this.sql = sql;
    this.args = args;
  }
  bind(...values) {
    const typed = values.map(normalizeArg);
    const next = new _TursoPrepared(this.client, this.sql, [...this.args, ...typed]);
    this.next = next;
    return next;
  }
  async first(column) {
    const result = await this._execute();
    const rows = toObjects(result.rows, result.columns);
    if (rows.length === 0) return null;
    const row = rows[0];
    if (column) {
      const val = row[column];
      if (val === void 0 || val === null) return null;
      return val;
    }
    return row;
  }
  async all() {
    const result = await this._execute();
    return {
      results: toObjects(result.rows, result.columns),
      success: true,
      meta: { duration: 0, changes: 0, last_row_id: 0 }
    };
  }
  async run() {
    const result = await this._execute();
    return {
      results: [],
      success: true,
      meta: {
        duration: 0,
        changes: result.rowsAffected ?? 0,
        last_row_id: Number(result.lastInsertRowid ?? 0)
      }
    };
  }
  async _execute() {
    return this.client.execute(this.sql, this.args);
  }
};
function toObjects(rows, columns) {
  const names = columns ?? [];
  return (rows ?? []).map((row) => {
    if (!Array.isArray(row)) return row;
    const plain = {};
    names.forEach((name2, i) => {
      plain[name2] = row[i];
    });
    return plain;
  });
}
function normalizeArg(value) {
  if (value === null || value === void 0) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (typeof value === "number") return Math.round(value);
  if (typeof value === "string") return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (value instanceof Uint8Array) return value;
  if (typeof value === "bigint") return value;
  if (value instanceof Date) return value;
  return String(value);
}
async function batch(client, stmts) {
  if (stmts.length === 0) return [];
  const list = stmts.map((s) => ({
    sql: s.sql,
    args: s.args
  }));
  const results = await client.batch(list);
  return (results ?? []).map((r) => ({
    results: toObjects(r.rows, r.columns),
    success: true,
    meta: { duration: 0, changes: r.rowsAffected ?? 0, last_row_id: Number(r.lastInsertRowid ?? 0) }
  }));
}
async function exec(client, sql) {
  const r = await client.execute(sql, []);
  return { count: r.rowsAffected ?? 0 };
}
function adaptTurso(url, token) {
  if (!url || !token) throw new Error("Turso credentials missing");
  const client = createClient({ url, authToken: token });
  return {
    prepare(sql) {
      return new TursoPrepared(client, sql, []);
    },
    async batch(stmts) {
      return batch(client, stmts);
    },
    async exec(sql) {
      return exec(client, sql);
    }
  };
}

// worker/vercel-media.ts
function b64ToBytes(base64) {
  const bin = atob(base64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function bytesToB64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s);
}
function shortEtag(bytes) {
  let hash = 2166136261;
  for (let i = 0; i < bytes.length; i++) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 16777619);
  }
  return `"${bytes.length.toString(16)}-${(hash >>> 0).toString(16)}"`;
}
function mediaFor(db) {
  return {
    put(key, value, options) {
      const meta = options?.["httpMetadata"] ?? {};
      const content_type = meta["contentType"] ?? "application/octet-stream";
      const cache_control = meta["cacheControl"] ?? "public, max-age=31536000, immutable";
      const data = value instanceof ArrayBuffer ? bytesToB64(new Uint8Array(value)) : value;
      return db.prepare(
        `INSERT OR REPLACE INTO media (key, content_type, cache_control, data, created_at) VALUES (?, ?, ?, ?, ?)`
      ).bind(key, content_type, cache_control, data, (/* @__PURE__ */ new Date()).toISOString()).run().then(() => void 0);
    },
    async get(key) {
      const row = await db.prepare(
        `SELECT key, content_type, cache_control, data FROM media WHERE key = ?`
      ).bind(key).first();
      if (!row || !row.data) return null;
      const bytes = b64ToBytes(row.data);
      return {
        body: bytes,
        httpEtag: shortEtag(bytes),
        writeHttpMetadata(headers) {
          headers.set("content-type", row.content_type ?? "application/octet-stream");
          headers.set("cache-control", row.cache_control ?? "public, max-age=31536000, immutable");
          headers.set("content-length", String(bytes.byteLength));
        }
      };
    },
    async delete(key) {
      await db.prepare(`DELETE FROM media WHERE key = ?`).bind(key).run();
    }
  };
}
function mediaStore(db) {
  if (db) return mediaFor(db);
  return mediaFor(null);
}

// server/handler.ts
var config = { runtime: "nodejs" };
var hasTurso = Boolean(process.env.TURSO_DATABASE_URL && process.env.TURSO_AUTH_TOKEN);
function envFor() {
  const db = hasTurso ? adaptTurso(process.env.TURSO_DATABASE_URL, process.env.TURSO_AUTH_TOKEN) : null;
  return {
    DB: db,
    FILES: mediaStore(db),
    ASSETS: null,
    APP_NAME: process.env.APP_NAME ?? "BlackHole MarketPlace",
    APP_ORIGIN: process.env.APP_ORIGIN ?? null,
    SESSION_SECRET: process.env.SESSION_SECRET ?? null,
    PAYMENTS_MODE: process.env.PAYMENTS_MODE ?? "manual",
    BKASH_NUMBER: process.env.BKASH_NUMBER ?? null,
    LTC_ADDRESS: process.env.LTC_ADDRESS ?? null,
    USD_BDT_RATE: process.env.USD_BDT_RATE ?? "134",
    LTC_USD_RATE: process.env.LTC_USD_RATE ?? null,
    USDT_BDT_RATE: process.env.USDT_BDT_RATE ?? "124",
    LTC_CONFIRMATIONS: process.env.LTC_CONFIRMATIONS ?? "1",
    LTC_EXPLORER_API: process.env.LTC_EXPLORER_API ?? null,
    DROPLO_API_KEY: process.env.DROPLO_API_KEY ?? null,
    DROPLO_BASE_URL: process.env.DROPLO_BASE_URL ?? "https://blackhole.droplo.online",
    SUPPORT_EMAIL: process.env.SUPPORT_EMAIL ?? null,
    SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID ?? null,
    SSLCOMMERZ_STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD ?? null,
    SSLCOMMERZ_SANDBOX: process.env.SSLCOMMERZ_SANDBOX ?? "true",
    AAMARPAY_STORE_ID: process.env.AAMARPAY_STORE_ID ?? null,
    AAMARPAY_SIGNATURE_KEY: process.env.AAMARPAY_SIGNATURE_KEY ?? null,
    AAMARPAY_SANDBOX: process.env.AAMARPAY_SANDBOX ?? "true",
    RESEND_API_KEY: process.env.RESEND_API_KEY ?? null,
    RESEND_FROM: process.env.RESEND_FROM ?? null,
    DISCORD_BOT_TOKEN: process.env.DISCORD_BOT_TOKEN ?? null,
    DISCORD_CHANNEL_ID: process.env.DISCORD_CHANNEL_ID ?? null,
    DISCORD_WEBHOOK_URL: process.env.DISCORD_WEBHOOK_URL ?? null,
    ADMIN_EMAIL: process.env.ADMIN_EMAIL ?? null,
    ADMIN_PASSWORD: process.env.ADMIN_PASSWORD ?? null,
    ADMIN_SETUP_TOKEN: process.env.ADMIN_SETUP_TOKEN ?? null
  };
}
async function fetchHandler(req) {
  if (!hasTurso && process.env.NODE_ENV === "production") {
    return new Response(
      JSON.stringify({ error: "Database is not configured. Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN." }),
      {
        status: 503,
        headers: { "content-type": "application/json; charset=utf-8" }
      }
    );
  }
  const worker = await Promise.resolve().then(() => (init_worker(), worker_exports));
  const app2 = worker.default;
  return app2.fetch(req, envFor());
}
var handler_default = { fetch: fetchHandler };
export {
  config,
  handler_default as default
};
