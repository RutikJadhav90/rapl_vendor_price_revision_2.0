sap.ui.define([
    "sap/ui/core/UIComponent",
    "vendorpricerevision2/0/model/models",
    "sap/ui/model/json/JSONModel"
], (UIComponent, models, JSONModel) => {
    "use strict";

    return UIComponent.extend("vendorpricerevision2.0.Component", {
        metadata: {
            manifest: "json",
            interfaces: [
                "sap.ui.core.IAsyncContentCreation"
            ]
        },

        init() {
            UIComponent.prototype.init.apply(this, arguments);
            this.setModel(models.createDeviceModel(), "device");

            var oStepModel = new JSONModel({
                step1: true,
                step2: true,
                step3: true,
                step4: true,
                step5: true
            });
            this.setModel(oStepModel, "stepModel");
             var oUIModel = new JSONModel({
                showConfirm: false,
                showExtraColumns: false,
                isDownloadDone: false,
                isConfirmed: false
            });
            this.setModel(oUIModel, "ui");
            this.getRouter().initialize();
        }
    });
});