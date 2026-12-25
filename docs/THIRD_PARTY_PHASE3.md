# Phase 3 Dependency Notices

This file inventories dependencies newly introduced by Phase 3; it is not a replacement for the licenses of pre-existing dependencies. Versions were checked against the installed lockfile. No project license was added or changed. No root project license file was present; the owner must decide project licensing before distributing commercially. This inventory is not legal advice or a certification of the complete dependency tree.

| Package | Installed version | Use | License |
| --- | --- | --- | --- |
| papaparse | 5.7.2 | Browser CSV parser/writer, lazily loaded | MIT |
| @types/papaparse | 5.5.3 | Development-only declarations | MIT |
| ajv | 8.20.0 | Development-only schema fixture tests | MIT |
| ajv-formats | 3.0.1 | Development-only schema formats | MIT |
| fast-deep-equal | 3.1.3 | Validation development dependency | MIT |
| json-schema-traverse | 1.0.0 | Validation development dependency | MIT |
| require-from-string | 2.0.2 | Validation development dependency | MIT |
| fast-uri | 3.1.9 | Validation development dependency | BSD-3-Clause |

These permissive licenses permit commercial use subject to their notice/other conditions. Retain the installed package notices with any redistributed source/tooling, and include applicable notices with browser distributions. Ajv and its development dependencies are not imported by application code. No paid service, restricted stock asset, provider SDK or API key was introduced.

## MIT Notices

The following packages carry the MIT permission/disclaimer reproduced below, with these respective copyright notices:

```text
papaparse:
Copyright (c) 2015 Matthew Holt

@types/papaparse:
Copyright (c) Microsoft Corporation.

ajv:
Copyright (c) 2015-2021 Evgeny Poberezkin

ajv-formats:
Copyright (c) 2020 Evgeny Poberezkin

fast-deep-equal:
Copyright (c) 2017 Evgeny Poberezkin

json-schema-traverse:
Copyright (c) 2017 Evgeny Poberezkin

require-from-string:
Copyright (c) Vsevolod Strukchinsky <floatdrop@gmail.com> (github.com/floatdrop)

The MIT License (MIT)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## fast-uri BSD-3-Clause Notice

```text
Copyright (c) 2011-2021, Gary Court until https://github.com/garycourt/uri-js/commit/a1acf730b4bba3f1097c9f52e7d9d3aba8cdcaae
Copyright (c) 2021-present The Fastify team <https://github.com/fastify/fastify#team>
All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are met:
    * Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above copyright
      notice, this list of conditions and the following disclaimer in the
      documentation and/or other materials provided with the distribution.
    * The names of any contributors may not be used to endorse or promote
      products derived from this software without specific prior written
      permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND
ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED
WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE
DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDERS AND CONTRIBUTORS BE LIABLE FOR ANY
DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES
(INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES;
LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND
ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS
SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.

                                  *   *   *

The complete list of contributors can be found at:
- https://github.com/garycourt/uri-js/graphs/contributors
```

The authoritative package-local files are `node_modules/<package>/LICENSE` (`license` for require-from-string). Retain any additional notices that accompany a particular redistributed package version.
