sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/m/MessageToast"
], (Controller, MessageToast) => {
    "use strict";

    return Controller.extend("vendorpricerevision2.0.controller.View1", {

        onInit: function () {
            var oModel = new sap.ui.model.json.JSONModel({
                step1: true,
                step2: true,
                step3: true,
                step4: true,
                step5: true
            });
            this.getView().setModel(oModel, "stepModel");
        },

        onTilePress: function (oEvent) {

            var oView = this.getView();
            var sRoute = oEvent.getSource().getCustomData()[0].getValue();
            var oModel = this.getOwnerComponent().getModel("stepModel");

            if (sRoute === "UploadVPRData" && !oModel.getProperty("/step1")) {
                MessageToast.show("Please Complete VPR Data First");
                return;
            }

            if (sRoute === "VPRApproval" && !oModel.getProperty("/step2")) {
                MessageToast.show("Please Complete Upload First");
                return;
            }

            if (sRoute === "VPRRequest" && !oModel.getProperty("/step3")) {
                MessageToast.show("Please Complete Approval First");
                return;
            }

            if (sRoute === "VPRPark" && !oModel.getProperty("/step4")) {
                MessageToast.show("Please Complete Request First");
                return;
            }

            if (sRoute === "VPRPost" && !oModel.getProperty("/step5")) {
                MessageToast.show("Please Complete Park First");
                return;
            }
            oView.setBusy(true);

            setTimeout(() => {

                this.getOwnerComponent().getRouter().navTo(sRoute);
                oView.setBusy(false);

            }, 500);
        }
    });
});