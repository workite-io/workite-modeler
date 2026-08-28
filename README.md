# Workite Modeler

The visual workflow editor for Workite based on [bpmn.io](https://bpmn.io/).

![Workite Modeler](docs/screenshot.png)


## Installation

### All Platforms

[Download a release](https://github.com/workite-io/workite-modeler/releases), extract it, and run the application.


## Resources

* [Download](https://github.com/workite-io/workite-modeler/releases)
* [Report a Bug](https://github.com/workite-io/workite-modeler/issues/new/choose)


## Building the Application

```sh
# checkout a tag
git checkout v1.1.0

# install dependencies
npm install

# execute all checks (lint, test and build)
npm run all

# build the application to ./dist
npm run build
```


### Development Setup

Spin up the application for development, all strings attached:

```sh
npm run dev
```


## Code of Conduct

This project adheres to the Contributor Covenant [Code of Conduct](/CODE_OF_CONDUCT.md).


## License

MIT

Contains parts ([bpmn-js](https://github.com/bpmn-io/bpmn-js)) released under the [bpmn.io license](http://bpmn.io/license).
